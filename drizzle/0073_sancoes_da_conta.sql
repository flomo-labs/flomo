-- Sanções sobre a conta (#801, parte da moderação #89): advertir, suspender e
-- banir. Acrescenta `account_sanctions`, deixa `moderation_actions.report_id`
-- nulo (sanção direta ao perfil) e aceita `warn`, `suspend` e `ban` como ação.
-- Funções novas: aplicar e desfazer sanção, restrição de quem está logado,
-- avisos e histórico. Troca o corpo de quatro funções da #799 (mesma
-- assinatura): contestar e decidir passam a valer também para sanção
-- (decidida por quem tem `sanctions`; banimento, só admin), a fila de
-- contestações de comentário ignora sanção e o resumo de avisos conta as
-- sanções. Gatilhos novos recusam (SQLSTATE SN001) comentar, editar comentário,
-- seguir, denunciar e editar o perfil público a quem está suspenso ou banido.
-- Compatível com o código em produção: nada novo é chamado por ele; só quem
-- recebe uma sanção passa a ser recusado. Tudo abaixo da última policy foi
-- escrito à mão.
CREATE TABLE "account_sanctions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"action_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"days" integer,
	"starts_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone,
	"lifted_at" timestamp with time zone,
	"lifted_by" uuid,
	"lift_reason" text,
	CONSTRAINT "account_sanctions_action_unique" UNIQUE("action_id"),
	CONSTRAINT "account_sanctions_kind" CHECK ("account_sanctions"."kind" in ('warn', 'suspend', 'ban')),
	CONSTRAINT "account_sanctions_term" CHECK (("account_sanctions"."kind" = 'suspend' and "account_sanctions"."days" in (1, 7, 30) and "account_sanctions"."ends_at" is not null) or ("account_sanctions"."kind" <> 'suspend' and "account_sanctions"."days" is null and "account_sanctions"."ends_at" is null)),
	CONSTRAINT "account_sanctions_lift_reason" CHECK ("account_sanctions"."lift_reason" is null or (char_length("account_sanctions"."lift_reason") between 1 and 500 and "account_sanctions"."lift_reason" ~ '[^[:space:]]'))
);
--> statement-breakpoint
ALTER TABLE "account_sanctions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "moderation_actions" DROP CONSTRAINT "moderation_actions_action";--> statement-breakpoint
ALTER TABLE "moderation_actions" ALTER COLUMN "report_id" DROP NOT NULL;--> statement-breakpoint
CREATE INDEX "account_sanctions_user_idx" ON "account_sanctions" USING btree ("user_id","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "account_sanctions_one_active_ban" ON "account_sanctions" USING btree ("user_id") WHERE "account_sanctions"."kind" = 'ban' and "account_sanctions"."lifted_at" is null;--> statement-breakpoint
ALTER TABLE "moderation_actions" ADD CONSTRAINT "moderation_actions_action" CHECK ("moderation_actions"."action" in ('hide', 'remove', 'mark_spoiler', 'dismiss', 'warn', 'suspend', 'ban'));--> statement-breakpoint
CREATE POLICY "account_sanctions_select_own_or_moderator" ON "account_sanctions" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("account_sanctions"."user_id" = (select app.current_user_id()) or (select app.has_permission('sanctions')));
--> statement-breakpoint
-- Privilégios (#98): o cliente só lê; a escrita é só pelas funções.
revoke all on table public.account_sanctions from anon;
--> statement-breakpoint
revoke insert, update, delete on table public.account_sanctions from authenticated;
--> statement-breakpoint
grant select on table public.account_sanctions to authenticated;
--> statement-breakpoint
-- app.restriction_of: 'banned', 'suspended' ou nulo para uma pessoa. Interna:
-- só os gatilhos (security definer) a chamam, nunca o cliente, para ninguém
-- consultar a restrição dos outros.
create function app.restriction_of(p_user uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when exists (
      select 1 from public.account_sanctions s
      where s.user_id = p_user and s.kind = 'ban' and s.lifted_at is null
    ) then 'banned'
    when exists (
      select 1 from public.account_sanctions s
      where s.user_id = p_user and s.kind = 'suspend'
        and s.lifted_at is null and s.ends_at > now()
    ) then 'suspended'
    else null
  end;
$$;
--> statement-breakpoint
revoke execute on function app.restriction_of(uuid) from public, anon, authenticated;
--> statement-breakpoint
-- Gatilho: recusa a escrita quando a pessoa dona da linha está suspensa ou
-- banida. O argumento é a coluna com o id da pessoa.
create function app.block_if_restricted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (to_jsonb(new) ->> tg_argv[0])::uuid;
begin
  if app.restriction_of(v_user) is not null then
    raise exception 'account restricted' using errcode = 'SN001';
  end if;
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function app.block_if_restricted() from public, anon, authenticated;
--> statement-breakpoint
create trigger comments_block_restricted_insert
  before insert on public.comments
  for each row execute function app.block_if_restricted('user_id');
--> statement-breakpoint
create trigger comments_block_restricted_edit
  before update on public.comments
  for each row when (old.body is distinct from new.body)
  execute function app.block_if_restricted('user_id');
--> statement-breakpoint
create trigger follows_block_restricted
  before insert on public.follows
  for each row execute function app.block_if_restricted('follower_id');
--> statement-breakpoint
create trigger reports_block_restricted
  before insert on public.reports
  for each row execute function app.block_if_restricted('reporter_id');
--> statement-breakpoint
create trigger profiles_block_restricted
  before update on public.profiles
  for each row when (
    old.display_name is distinct from new.display_name
    or old.bio is distinct from new.bio
    or old.avatar_url is distinct from new.avatar_url
    or old.social_links is distinct from new.social_links
  )
  execute function app.block_if_restricted('id');
--> statement-breakpoint
-- app.my_restriction: a restrição ativa de quem está logado (a mais longa, se
-- houver mais de uma suspensão). Nenhuma linha = sem restrição.
create function app.my_restriction()
returns table (kind text, ends_at timestamptz)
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
    select r.kind, r.ends_at from (
      select 'banned'::text as kind, null::timestamptz as ends_at, 2 as rank
      from public.account_sanctions s
      where s.user_id = v_user and s.kind = 'ban' and s.lifted_at is null
      union all
      select 'suspended', max(s.ends_at), 1
      from public.account_sanctions s
      where s.user_id = v_user and s.kind = 'suspend'
        and s.lifted_at is null and s.ends_at > now()
      having count(*) > 0
    ) r
    order by r.rank desc
    limit 1;
end;
$$;
--> statement-breakpoint
revoke execute on function app.my_restriction() from public, anon;
--> statement-breakpoint
grant execute on function app.my_restriction() to authenticated;
--> statement-breakpoint
-- app.moderation_sanction_apply: aplica uma sanção. Exige a permissão
-- `sanctions`; banimento exige ser admin. Entrada inválida: 22023. Devolve:
-- ok | self | protected | ban_requires_admin | not_found | already_banned |
-- report_not_found | already_handled | report_mismatch. Com `p_report_id` a
-- denúncia (aberta, e sobre a mesma pessoa) é resolvida junto com as outras
-- abertas do mesmo alvo.
create function app.moderation_sanction_apply(
  p_user uuid,
  p_kind text,
  p_days integer,
  p_reason text,
  p_report_id uuid default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := app.current_user_id();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_actor_role text;
  v_target_role text;
  v_report public.reports%rowtype;
  v_action_id uuid;
begin
  if v_actor is null or not app.has_permission('sanctions') then
    raise exception 'permission required' using errcode = '42501';
  end if;
  if p_user is null
     or p_kind is null
     or p_kind not in ('warn', 'suspend', 'ban')
     or (p_kind = 'suspend') is distinct from (p_days is not null)
     or (p_kind = 'suspend' and p_days not in (1, 7, 30))
     or char_length(v_reason) not between 1 and 500 then
    raise exception 'invalid sanction' using errcode = '22023';
  end if;

  select r.role into v_actor_role from public.user_roles r where r.user_id = v_actor;
  if p_kind = 'ban' and v_actor_role is distinct from 'admin' then
    return 'ban_requires_admin';
  end if;
  if p_user = v_actor then
    return 'self';
  end if;
  select r.role into v_target_role from public.user_roles r where r.user_id = p_user;
  if v_target_role = 'admin' and v_actor_role is distinct from 'admin' then
    return 'protected';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user) then
    return 'not_found';
  end if;
  if p_kind = 'ban' and app.restriction_of(p_user) = 'banned' then
    return 'already_banned';
  end if;

  if p_report_id is not null then
    select * into v_report from public.reports r where r.id = p_report_id for update;
    if not found then
      return 'report_not_found';
    end if;
    if v_report.status <> 'open' then
      return 'already_handled';
    end if;
    if v_report.target_user_id <> p_user then
      return 'report_mismatch';
    end if;
  end if;

  insert into public.moderation_actions (
    report_id, actor_id, actor_role, permission, action,
    target_type, target_id, target_user_id, reason
  ) values (
    p_report_id, v_actor, v_actor_role, 'sanctions', p_kind,
    'profile', p_user, p_user, v_reason
  ) returning id into v_action_id;

  insert into public.account_sanctions (action_id, user_id, kind, days, ends_at)
  values (
    v_action_id, p_user, p_kind, p_days,
    case when p_kind = 'suspend' then now() + make_interval(days => p_days) end
  );

  if p_report_id is not null then
    update public.reports r set status = 'resolved'
    where r.target_type = v_report.target_type
      and r.target_id = v_report.target_id
      and r.status = 'open';
  end if;
  return 'ok';
exception when unique_violation then
  return 'already_banned';
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_sanction_apply(uuid, text, integer, text, uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_sanction_apply(uuid, text, integer, text, uuid) to authenticated;
--> statement-breakpoint
-- app.moderation_sanction_lift: desfaz uma sanção ainda não desfeita, com
-- motivo (1 a 500 caracteres). Exige `sanctions`; banimento, só admin. Devolve:
-- ok | not_found | already_lifted | self | protected | ban_requires_admin.
create function app.moderation_sanction_lift(p_sanction_id uuid, p_reason text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := app.current_user_id();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_sanction public.account_sanctions%rowtype;
  v_actor_role text;
  v_target_role text;
begin
  if v_actor is null or not app.has_permission('sanctions') then
    raise exception 'permission required' using errcode = '42501';
  end if;
  if p_sanction_id is null or char_length(v_reason) not between 1 and 500 then
    raise exception 'invalid sanction lift' using errcode = '22023';
  end if;
  select * into v_sanction from public.account_sanctions s
    where s.id = p_sanction_id for update;
  if not found then
    return 'not_found';
  end if;
  if v_sanction.lifted_at is not null then
    return 'already_lifted';
  end if;
  select r.role into v_actor_role from public.user_roles r where r.user_id = v_actor;
  if v_sanction.kind = 'ban' and v_actor_role is distinct from 'admin' then
    return 'ban_requires_admin';
  end if;
  if v_sanction.user_id = v_actor then
    return 'self';
  end if;
  select r.role into v_target_role from public.user_roles r
    where r.user_id = v_sanction.user_id;
  if v_target_role = 'admin' and v_actor_role is distinct from 'admin' then
    return 'protected';
  end if;
  update public.account_sanctions s
  set lifted_at = now(), lifted_by = v_actor, lift_reason = v_reason
  where s.id = v_sanction.id;
  return 'ok';
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_sanction_lift(uuid, text) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_sanction_lift(uuid, text) to authenticated;
--> statement-breakpoint
-- app.moderation_sanction_history: o histórico de sanções de uma pessoa, da
-- mais recente para a mais antiga (até 100), para quem aplica decidir a
-- próxima. `counts_as_repeat`: não desfeita e dentro de 365 dias. Só para
-- quem tem `sanctions`.
create function app.moderation_sanction_history(p_user uuid)
returns table (
  sanction_id uuid,
  action_id uuid,
  kind text,
  days integer,
  starts_at timestamptz,
  ends_at timestamptz,
  lifted_at timestamptz,
  reason text,
  actor_id uuid,
  counts_as_repeat boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.has_permission('sanctions') then
    raise exception 'permission required' using errcode = '42501';
  end if;
  return query
    select s.id, s.action_id, s.kind, s.days, s.starts_at, s.ends_at, s.lifted_at,
           a.reason, a.actor_id,
           (s.lifted_at is null and s.starts_at > now() - interval '365 days')
    from public.account_sanctions s
    join public.moderation_actions a on a.id = s.action_id
    where s.user_id = p_user
    order by s.starts_at desc, s.id
    limit 100;
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_sanction_history(uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_sanction_history(uuid) to authenticated;
--> statement-breakpoint
-- app.my_sanction_notices: as sanções da própria pessoa, com a contestação.
-- Nunca quem agiu nem quem denunciou.
create function app.my_sanction_notices()
returns table (
  action_id uuid,
  kind text,
  days integer,
  reason text,
  created_at timestamptz,
  ends_at timestamptz,
  lifted_at timestamptz,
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
    select a.id, s.kind, s.days, a.reason, a.created_at, s.ends_at, s.lifted_at,
           k.id, k.status, k.message, k.review_reason, k.created_at, k.reviewed_at
    from public.moderation_actions a
    join public.account_sanctions s on s.action_id = a.id
    left join public.moderation_contests k on k.action_id = a.id
    where a.target_user_id = v_user
    order by a.created_at desc, a.id
    limit 50;
end;
$$;
--> statement-breakpoint
revoke execute on function app.my_sanction_notices() from public, anon;
--> statement-breakpoint
grant execute on function app.my_sanction_notices() to authenticated;
--> statement-breakpoint
-- app.moderation_notice_summary (#799): passa a contar também as sanções.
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
      and a.action in ('hide', 'remove', 'mark_spoiler', 'warn', 'suspend', 'ban');
end;
$$;
--> statement-breakpoint
-- app.moderation_contest_submit (#799): aceita também a sanção sobre a própria
-- conta.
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
      and a.action in ('hide', 'remove', 'mark_spoiler', 'warn', 'suspend', 'ban');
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
-- app.moderation_open_contests (#799): só contestação de comentário; a de
-- sanção tem fila própria (app.moderation_open_sanction_contests).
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
      and a.action in ('hide', 'remove', 'mark_spoiler')
    left join public.comments c
      on c.id = a.target_id and a.target_type = 'comment'
    where k.status = 'open'
    order by k.created_at, k.id
    limit p_limit;
end;
$$;
--> statement-breakpoint
-- app.moderation_open_sanction_contests: contestações abertas de sanção, as
-- mais antigas primeiro (até 100). Só para quem tem `sanctions`.
create function app.moderation_open_sanction_contests(p_limit integer)
returns table (
  contest_id uuid,
  message text,
  created_at timestamptz,
  action_id uuid,
  kind text,
  days integer,
  reason text,
  actor_id uuid,
  action_created_at timestamptz,
  target_user_id uuid,
  ends_at timestamptz,
  lifted_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.has_permission('sanctions') then
    raise exception 'permission required' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and 100 then
    raise exception 'invalid limit' using errcode = '22023';
  end if;
  return query
    select k.id, k.message, k.created_at, a.id, s.kind, s.days, a.reason,
           a.actor_id, a.created_at, a.target_user_id, s.ends_at, s.lifted_at
    from public.moderation_contests k
    join public.moderation_actions a on a.id = k.action_id
    join public.account_sanctions s on s.action_id = a.id
    where k.status = 'open'
    order by k.created_at, k.id
    limit p_limit;
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_open_sanction_contests(integer) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_open_sanction_contests(integer) to authenticated;
--> statement-breakpoint
-- app.moderation_contest_review (#799): a contestação de sanção é decidida por
-- quem tem `sanctions` (banimento, só admin); a de comentário continua com
-- `reports`. Desfazer uma sanção a marca como desfeita. Devolve também
-- 'ban_requires_admin'.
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
