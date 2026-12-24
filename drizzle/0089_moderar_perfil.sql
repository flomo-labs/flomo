-- Moderação de perfil denunciado (#817): tabela `profile_content_removals`,
-- ações novas em `moderation_actions`, funções para limpar e ler o que foi
-- tirado, e gatilho que impede a pessoa de gravar o mesmo valor de novo.
-- Compatível com o código em produção, que não chama nada disto. Tudo abaixo do
-- último ALTER TABLE foi escrito à mão.
CREATE TABLE "profile_content_removals" (
	"action_id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"field" text NOT NULL,
	"previous_value" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profile_content_removals_field" CHECK ("profile_content_removals"."field" in ('display_name', 'bio', 'avatar', 'handle'))
);
--> statement-breakpoint
ALTER TABLE "profile_content_removals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "moderation_actions" DROP CONSTRAINT "moderation_actions_action";--> statement-breakpoint
ALTER TABLE "profile_content_removals" ADD CONSTRAINT "profile_content_removals_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "profile_content_removals_user_idx" ON "profile_content_removals" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "moderation_actions" ADD CONSTRAINT "moderation_actions_action" CHECK ("moderation_actions"."action" in ('hide', 'remove', 'mark_spoiler', 'dismiss', 'warn', 'suspend', 'ban', 'clear_display_name', 'clear_bio', 'clear_avatar', 'reset_handle'));
--> statement-breakpoint
-- Privilégios (#98): o que foi tirado só é lido e gravado pelas funções.
revoke all on table public.profile_content_removals from authenticated, anon;
--> statement-breakpoint
-- A restrição de conta (#801) vale para quem escreve no próprio perfil, não
-- para a moderação (funções security definer, que rodam como `postgres`): sem
-- isto, limpar o perfil de uma conta suspensa daria SN001.
drop trigger profiles_block_restricted on public.profiles;
--> statement-breakpoint
create trigger profiles_block_restricted
  before update on public.profiles
  for each row when (
    current_user <> 'postgres'
    and (
      old.display_name is distinct from new.display_name
      or old.bio is distinct from new.bio
      or old.avatar_url is distinct from new.avatar_url
      or old.social_links is distinct from new.social_links
    )
  )
  execute function app.block_if_restricted('id');
--> statement-breakpoint
-- A pessoa não grava de novo o que a moderação tirou (SQLSTATE MD001), a não
-- ser que a contestação tenha desfeito a ação. Texto é comparado sem
-- diferenciar maiúsculas nem espaços nas pontas, e o nome de usuário também
-- sem `.` e `_`.
create function app.block_removed_profile_content()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.profile_content_removals m
    left join public.moderation_contests k on k.action_id = m.action_id
    where m.user_id = new.id
      and k.status is distinct from 'reversed'
      and case m.field
        when 'display_name' then
          new.display_name is distinct from old.display_name
          and lower(btrim(new.display_name)) = lower(btrim(m.previous_value))
        when 'bio' then
          new.bio is distinct from old.bio
          and lower(btrim(new.bio)) = lower(btrim(m.previous_value))
        when 'avatar' then
          new.avatar_url is distinct from old.avatar_url
          and new.avatar_url = m.previous_value
        else
          new.handle is distinct from old.handle
          and replace(replace(new.handle, '.', ''), '_', '')
            = replace(replace(m.previous_value, '.', ''), '_', '')
      end
  ) then
    raise exception 'content removed by moderation' using errcode = 'MD001';
  end if;
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function app.block_removed_profile_content() from public, anon, authenticated;
--> statement-breakpoint
create trigger profiles_block_removed_content
  before update of display_name, bio, avatar_url, handle on public.profiles
  for each row when (current_user <> 'postgres')
  execute function app.block_removed_profile_content();
--> statement-breakpoint
-- app.moderation_profile_clear: o moderador tira do perfil denunciado os campos
-- escolhidos (nome de exibição, bio, foto e nome de usuário), em nome de quem
-- está logado. O nome de usuário vira um provisório e a pessoa escolhe outro.
-- O arquivo da foto é apagado pelo servidor, com o `target_user_id` devolvido.
--
-- Quem: `reports` (admin vale como todas), senão 42501. Entrada inválida:
-- 22023. As mesmas proteções de `app.moderation_act`: 'self' e 'protected'.
-- Cada campo com conteúdo vira uma ação em `moderation_actions` e uma linha em
-- `profile_content_removals`; campo já vazio (ou nome de usuário já
-- provisório) é ignorado, e sem nenhum com conteúdo devolve 'nothing_to_clear'
-- sem gravar nada. Agir resolve todas as denúncias abertas do perfil.
-- Devolve `result`: ok | not_found | already_handled | self | protected
-- | not_applicable | target_gone | nothing_to_clear.
create function app.moderation_profile_clear(
  p_report_id uuid,
  p_fields text[],
  p_reason text
)
returns table (result text, target_user_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := app.current_user_id();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_report public.reports%rowtype;
  v_profile public.profiles%rowtype;
  v_actor_role text;
  v_target_role text;
  v_field text;
  v_previous text;
  v_action_id uuid;
  v_cleared text[] := '{}';
begin
  if v_actor is null or not app.has_permission('reports') then
    raise exception 'permission required' using errcode = '42501';
  end if;
  if p_report_id is null
     or p_fields is null
     or cardinality(p_fields) not between 1 and 4
     or not p_fields <@ array['display_name', 'bio', 'avatar', 'handle']
     or (select count(distinct f) from unnest(p_fields) f) <> cardinality(p_fields)
     or char_length(v_reason) not between 1 and 500 then
    raise exception 'invalid profile moderation' using errcode = '22023';
  end if;

  select * into v_report from public.reports r where r.id = p_report_id for update;
  if not found then
    return query select 'not_found'::text, null::uuid;
    return;
  end if;
  if v_report.status <> 'open' then
    return query select 'already_handled'::text, null::uuid;
    return;
  end if;
  if v_report.target_user_id = v_actor then
    return query select 'self'::text, null::uuid;
    return;
  end if;
  select r.role into v_actor_role from public.user_roles r where r.user_id = v_actor;
  select r.role into v_target_role from public.user_roles r
    where r.user_id = v_report.target_user_id;
  if v_target_role = 'admin' and v_actor_role is distinct from 'admin' then
    return query select 'protected'::text, null::uuid;
    return;
  end if;
  if v_report.target_type <> 'profile' then
    return query select 'not_applicable'::text, null::uuid;
    return;
  end if;
  select * into v_profile from public.profiles p
    where p.id = v_report.target_user_id for update;
  if not found then
    return query select 'target_gone'::text, null::uuid;
    return;
  end if;

  foreach v_field in array p_fields loop
    v_previous := case v_field
      when 'display_name' then v_profile.display_name
      when 'bio' then v_profile.bio
      when 'avatar' then v_profile.avatar_url
      else case when v_profile.handle !~ '^u_[0-9a-f]{12}$' then v_profile.handle end
    end;
    continue when coalesce(btrim(v_previous), '') = '';

    insert into public.moderation_actions (
      report_id, actor_id, actor_role, permission, action,
      target_type, target_id, target_user_id, reason
    ) values (
      v_report.id, v_actor, v_actor_role, 'reports',
      case v_field
        when 'handle' then 'reset_handle'
        else 'clear_' || v_field
      end,
      'profile', v_profile.id, v_profile.id, v_reason
    ) returning id into v_action_id;
    insert into public.profile_content_removals (action_id, user_id, field, previous_value)
    values (v_action_id, v_profile.id, v_field, v_previous);
    v_cleared := v_cleared || v_field;
  end loop;

  if cardinality(v_cleared) = 0 then
    return query select 'nothing_to_clear'::text, null::uuid;
    return;
  end if;

  update public.profiles p set
    display_name = case when 'display_name' = any (v_cleared) then null else p.display_name end,
    bio = case when 'bio' = any (v_cleared) then null else p.bio end,
    avatar_url = case when 'avatar' = any (v_cleared) then null else p.avatar_url end,
    handle = case
      when 'handle' = any (v_cleared)
        then 'u_' || left(replace(gen_random_uuid()::text, '-', ''), 12)
      else p.handle
    end
  where p.id = v_profile.id;

  update public.reports r set status = 'resolved'
  where r.target_type = v_report.target_type
    and r.target_id = v_report.target_id
    and r.status = 'open';

  return query select 'ok'::text, v_profile.id;
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_profile_clear(uuid, text[], text) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_profile_clear(uuid, text[], text) to authenticated;
--> statement-breakpoint
-- app.moderation_profile_removals: o valor tirado de cada ação, para o aviso de
-- quem foi moderado (só as próprias) e para quem tem `reports` (fila de
-- contestações). No máximo 100 ações por chamada.
create function app.moderation_profile_removals(p_action_ids uuid[])
returns table (action_id uuid, field text, previous_value text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_action_ids is null or cardinality(p_action_ids) > 100 then
    raise exception 'invalid ids' using errcode = '22023';
  end if;
  return query
    select m.action_id, m.field, m.previous_value
    from public.profile_content_removals m
    where m.action_id = any (p_action_ids)
      and (m.user_id = v_user or app.has_permission('reports'));
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_profile_removals(uuid[]) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_profile_removals(uuid[]) to authenticated;
--> statement-breakpoint
-- app.moderation_reported_profiles: a bio do perfil de cada denúncia ABERTA de
-- perfil, para quem tem `reports` ver o que foi denunciado, mesmo em perfil
-- privado. O resumo (nome, nome de usuário e foto) segue em
-- app.admin_profile_summaries. No máximo 100 denúncias por chamada.
create function app.moderation_reported_profiles(p_report_ids uuid[])
returns table (report_id uuid, bio text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.has_permission('reports') then
    raise exception 'permission required' using errcode = '42501';
  end if;
  if p_report_ids is null or cardinality(p_report_ids) > 100 then
    raise exception 'invalid ids' using errcode = '22023';
  end if;
  return query
    select r.id, p.bio
    from public.reports r
    join public.profiles p on p.id = r.target_user_id
    where r.id = any (p_report_ids)
      and r.target_type = 'profile'
      and r.status = 'open';
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_reported_profiles(uuid[]) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_reported_profiles(uuid[]) to authenticated;
--> statement-breakpoint
-- As funções abaixo mantêm a assinatura e só passam a conhecer as ações sobre
-- perfil: aviso, contagem, contestação, fila, decisão e notificação.
create or replace function app.my_moderation_notices()
returns table (
  action_id uuid,
  action text,
  reason text,
  created_at timestamptz,
  comment_id uuid,
  title_id uuid,
  comment_body text,
  contest_id uuid,
  contest_status text,
  contest_message text,
  contest_review_reason text,
  contest_created_at timestamptz,
  contest_reviewed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  return query
    select a.id, a.action, a.reason, a.created_at,
           c.id, c.title_id, c.body,
           k.id, k.status, k.message, k.review_reason, k.created_at, k.reviewed_at
    from public.moderation_actions a
    left join public.comments c
      on c.id = a.target_id and c.user_id = v_user and a.target_type = 'comment'
    left join public.moderation_contests k on k.action_id = a.id
    where a.target_user_id = v_user
      and a.action in ('hide', 'remove', 'mark_spoiler',
        'clear_display_name', 'clear_bio', 'clear_avatar', 'reset_handle')
    order by a.created_at desc, a.id
    limit 50;
end;
$$;
--> statement-breakpoint
create or replace function app.moderation_notice_summary()
returns table (total integer, unseen integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  v_seen timestamptz;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  select v.seen_at into v_seen from public.moderation_notice_views v
    where v.user_id = v_user;
  return query
    select count(*)::integer,
           (count(*) filter (where v_seen is null or a.created_at > v_seen))::integer
    from public.moderation_actions a
    where a.target_user_id = v_user
      and a.action in ('hide', 'remove', 'mark_spoiler', 'warn', 'suspend', 'ban',
        'clear_display_name', 'clear_bio', 'clear_avatar', 'reset_handle');
end;
$$;
--> statement-breakpoint
create or replace function app.moderation_contest_submit(p_action_id uuid, p_message text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  v_message text := btrim(coalesce(p_message, ''));
  v_action public.moderation_actions%rowtype;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if p_action_id is null or char_length(v_message) not between 1 and 500 then
    raise exception 'invalid contest' using errcode = '22023';
  end if;
  select * into v_action from public.moderation_actions a
    where a.id = p_action_id
      and a.target_user_id = v_user
      and a.action in ('hide', 'remove', 'mark_spoiler', 'warn', 'suspend', 'ban',
        'clear_display_name', 'clear_bio', 'clear_avatar', 'reset_handle');
  if not found then
    return 'not_found';
  end if;
  insert into public.moderation_contests (action_id, user_id, message)
  values (v_action.id, v_user, v_message)
  on conflict (action_id) do nothing;
  if not found then
    return 'already_contested';
  end if;
  return 'ok';
end;
$$;
--> statement-breakpoint
create or replace function app.moderation_open_contests(p_limit integer)
returns table (
  contest_id uuid,
  message text,
  created_at timestamptz,
  action_id uuid,
  action text,
  reason text,
  actor_id uuid,
  action_created_at timestamptz,
  target_user_id uuid,
  comment_id uuid,
  title_id uuid,
  comment_body text,
  contains_spoilers boolean,
  moderation_status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.has_permission('reports') then
    raise exception 'permission required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 100 then
    raise exception 'invalid limit' using errcode = '22023';
  end if;
  return query
    select k.id, k.message, k.created_at, a.id, a.action, a.reason, a.actor_id,
           a.created_at, a.target_user_id,
           c.id, c.title_id, c.body, c.contains_spoilers, c.moderation_status
    from public.moderation_contests k
    join public.moderation_actions a on a.id = k.action_id
      and a.action in ('hide', 'remove', 'mark_spoiler',
        'clear_display_name', 'clear_bio', 'clear_avatar', 'reset_handle')
    left join public.comments c
      on c.id = a.target_id and a.target_type = 'comment'
    where k.status = 'open'
    order by k.created_at, k.id
    limit p_limit;
end;
$$;
--> statement-breakpoint
create or replace function app.moderation_contest_review(
  p_contest_id uuid,
  p_decision text,
  p_reason text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := app.current_user_id();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_contest public.moderation_contests%rowtype;
  v_action public.moderation_actions%rowtype;
  v_actor_role text;
  v_target_role text;
  v_is_sanction boolean;
  v_removal public.profile_content_removals%rowtype;
begin
  if v_actor is null
     or not (app.has_permission('reports') or app.has_permission('sanctions')) then
    raise exception 'permission required' using errcode = '42501';
  end if;
  if p_contest_id is null
     or p_decision is null
     or p_decision not in ('uphold', 'reverse')
     or char_length(v_reason) not between 1 and 500 then
    raise exception 'invalid contest review' using errcode = '22023';
  end if;

  select * into v_contest from public.moderation_contests k
    where k.id = p_contest_id for update;
  if not found then
    return 'not_found';
  end if;
  select * into v_action from public.moderation_actions a
    where a.id = v_contest.action_id;
  v_is_sanction := v_action.action in ('warn', 'suspend', 'ban');
  if not app.has_permission(case when v_is_sanction then 'sanctions' else 'reports' end) then
    raise exception 'permission required' using errcode = '42501';
  end if;
  if v_contest.status <> 'open' then
    return 'already_reviewed';
  end if;
  if v_contest.user_id = v_actor then
    return 'self';
  end if;
  if v_action.actor_id = v_actor then
    return 'same_actor';
  end if;
  select r.role into v_actor_role from public.user_roles r where r.user_id = v_actor;
  select r.role into v_target_role from public.user_roles r
    where r.user_id = v_contest.user_id;
  if v_target_role = 'admin' and v_actor_role is distinct from 'admin' then
    return 'protected';
  end if;
  if v_action.action = 'ban' and v_actor_role is distinct from 'admin' then
    return 'ban_requires_admin';
  end if;

  if p_decision = 'reverse' then
    if v_is_sanction then
      update public.account_sanctions s
      set lifted_at = now(), lifted_by = v_actor, lift_reason = v_reason
      where s.action_id = v_action.id and s.lifted_at is null;
    elsif v_action.target_type = 'comment' then
      if v_action.action in ('hide', 'remove') then
        update public.comments set moderation_status = 'published'
        where id = v_action.target_id
          and moderation_status = (
            case when v_action.action = 'hide' then 'hidden' else 'removed' end);
      else
        update public.comments
        set contains_spoilers = false, spoiler_by_moderation = false
        where id = v_action.target_id;
      end if;
    elsif v_action.target_type = 'profile' then
      -- Devolve o valor tirado só se o campo seguir como a moderação deixou.
      -- A foto não volta: o arquivo foi apagado. Nome de usuário que outra
      -- pessoa pegou também não volta.
      select * into v_removal from public.profile_content_removals m
        where m.action_id = v_action.id;
      if v_removal.field = 'display_name' then
        update public.profiles set display_name = v_removal.previous_value
        where id = v_action.target_id and coalesce(display_name, '') = '';
      elsif v_removal.field = 'bio' then
        update public.profiles set bio = v_removal.previous_value
        where id = v_action.target_id and coalesce(bio, '') = '';
      elsif v_removal.field = 'handle' then
        begin
          update public.profiles set handle = v_removal.previous_value
          where id = v_action.target_id and handle ~ '^u_[0-9a-f]{12}$';
        exception when unique_violation then
          null;
        end;
      end if;
    end if;
  end if;

  update public.moderation_contests k
  set status = case when p_decision = 'reverse' then 'reversed' else 'upheld' end,
      reviewer_id = v_actor,
      reviewer_role = v_actor_role,
      review_reason = v_reason,
      reviewed_at = now()
  where k.id = v_contest.id;
  return 'ok';
end;
$$;
--> statement-breakpoint
create or replace function app.notify_moderation_action()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.action in ('hide', 'remove', 'mark_spoiler',
      'clear_display_name', 'clear_bio', 'clear_avatar', 'reset_handle') then
    perform app.notification_create(
      new.target_user_id, 'moderation_notice', null, 'moderation_action', new.id, null);
  elsif new.action in ('warn', 'suspend', 'ban') then
    perform app.notification_create(
      new.target_user_id, 'moderation_sanction', null, 'moderation_action', new.id, null);
  end if;
  return new;
end;
$$;
