-- Aviso a quem foi moderado e contestação (#799, parte da moderação #89).
-- Acrescenta `moderation_contests` e `moderation_notice_views` e seis funções
-- novas; não muda nada existente. Compatível com o código em produção.
-- Tudo abaixo da última policy foi escrito à mão.
CREATE TABLE "moderation_contests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"action_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"message" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"reviewer_id" uuid,
	"reviewer_role" text,
	"review_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	CONSTRAINT "moderation_contests_action_unique" UNIQUE("action_id"),
	CONSTRAINT "moderation_contests_status" CHECK ("moderation_contests"."status" in ('open', 'upheld', 'reversed')),
	CONSTRAINT "moderation_contests_message" CHECK (char_length("moderation_contests"."message") between 1 and 500 and "moderation_contests"."message" ~ '[^[:space:]]')
);
--> statement-breakpoint
ALTER TABLE "moderation_contests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "moderation_notice_views" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "moderation_notice_views" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "moderation_contests_status_idx" ON "moderation_contests" USING btree ("status","created_at");--> statement-breakpoint
CREATE POLICY "moderation_contests_select_own_or_moderator" ON "moderation_contests" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("moderation_contests"."user_id" = (select app.current_user_id()) or (select app.has_permission('reports')));
--> statement-breakpoint
-- Privilégios (#98): o cliente só lê as contestações; escreve só pelas funções.
revoke all on table public.moderation_contests from anon;
--> statement-breakpoint
revoke insert, update, delete on table public.moderation_contests from authenticated;
--> statement-breakpoint
grant select on table public.moderation_contests to authenticated;
--> statement-breakpoint
-- Tabela interna, alcançada só por funções security definer.
revoke all on table public.moderation_notice_views from authenticated, anon;
--> statement-breakpoint
-- app.my_moderation_notices: avisos de quem foi moderado (ocultar, remover ou
-- marcar spoiler no comentário dele; dispensar não gera aviso). Devolve só o
-- que a pessoa pode saber: a ação, o motivo escrito pela moderação, o próprio
-- comentário e a contestação. Nunca quem agiu nem quem denunciou.
create function app.my_moderation_notices()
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
      and a.action in ('hide', 'remove', 'mark_spoiler')
    order by a.created_at desc, a.id
    limit 50;
end;
$$;
--> statement-breakpoint
revoke execute on function app.my_moderation_notices() from public, anon;
--> statement-breakpoint
grant execute on function app.my_moderation_notices() to authenticated;
--> statement-breakpoint
-- app.moderation_notice_summary: quantos avisos a pessoa tem e quantos são
-- novos desde a última vez que abriu a tela (ponto no menu).
create function app.moderation_notice_summary()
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
      and a.action in ('hide', 'remove', 'mark_spoiler');
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_notice_summary() from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_notice_summary() to authenticated;
--> statement-breakpoint
create function app.moderation_notices_mark_seen()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  insert into public.moderation_notice_views (user_id, seen_at)
  values (v_user, now())
  on conflict (user_id) do update set seen_at = excluded.seen_at;
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_notices_mark_seen() from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_notices_mark_seen() to authenticated;
--> statement-breakpoint
-- app.moderation_contest_submit: a pessoa moderada contesta uma ação sobre o
-- próprio comentário, uma vez por ação, com uma mensagem (1 a 500 caracteres).
-- Entrada inválida: 22023. Devolve: ok | not_found | already_contested.
-- `not_found` vale para ação de outra pessoa, de dispensa ou inexistente.
create function app.moderation_contest_submit(p_action_id uuid, p_message text)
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
      and a.action in ('hide', 'remove', 'mark_spoiler');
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
revoke execute on function app.moderation_contest_submit(uuid, text) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_contest_submit(uuid, text) to authenticated;
--> statement-breakpoint
-- app.moderation_open_contests: contestações abertas para a fila, as mais
-- antigas primeiro, com a ação original e o comentário (mesmo oculto ou
-- removido). Só para quem tem a permissão `reports`; no máximo 100.
create function app.moderation_open_contests(p_limit integer)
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
    left join public.comments c
      on c.id = a.target_id and a.target_type = 'comment'
    where k.status = 'open'
    order by k.created_at, k.id
    limit p_limit;
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_open_contests(integer) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_open_contests(integer) to authenticated;
--> statement-breakpoint
-- app.moderation_contest_review: outra pessoa com a permissão `reports` decide
-- uma contestação aberta, com motivo obrigatório (1 a 500 caracteres) que a
-- pessoa moderada vê. `uphold` mantém a ação; `reverse` desfaz: o comentário
-- volta a publicado (se ainda estiver no estado que a ação deixou) ou sem o spoiler da moderação, se o comentário ainda existir. Quem agiu
-- na ação original não decide a contestação ('same_actor'), ninguém decide a
-- própria ('self') e quem não é admin não decide sobre admin ('protected').
-- Uma decisão é final: a contestação não reabre. Entrada inválida: 22023.
-- Devolve: ok | not_found | already_reviewed | same_actor | self | protected.
create function app.moderation_contest_review(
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
begin
  if v_actor is null or not app.has_permission('reports') then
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
  if v_contest.status <> 'open' then
    return 'already_reviewed';
  end if;
  if v_contest.user_id = v_actor then
    return 'self';
  end if;
  select * into v_action from public.moderation_actions a
    where a.id = v_contest.action_id;
  if v_action.actor_id = v_actor then
    return 'same_actor';
  end if;
  select r.role into v_actor_role from public.user_roles r where r.user_id = v_actor;
  select r.role into v_target_role from public.user_roles r
    where r.user_id = v_contest.user_id;
  if v_target_role = 'admin' and v_actor_role is distinct from 'admin' then
    return 'protected';
  end if;

  if p_decision = 'reverse' and v_action.target_type = 'comment' then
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
revoke execute on function app.moderation_contest_review(uuid, text, text) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_contest_review(uuid, text, text) to authenticated;
