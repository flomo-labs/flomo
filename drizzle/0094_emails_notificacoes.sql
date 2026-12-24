CREATE TABLE "notification_email_sends" (
	"user_id" uuid NOT NULL,
	"type" text NOT NULL,
	"source_id" uuid NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_email_sends_pk" PRIMARY KEY("user_id","type","source_id"),
	CONSTRAINT "notification_email_sends_type" CHECK ("notification_email_sends"."type" in ('follow_request', 'moderation_notice', 'moderation_sanction', 'contest_outcome'))
);
--> statement-breakpoint
ALTER TABLE "notification_email_sends" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "notification_email_sends" ADD CONSTRAINT "notification_email_sends_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notification_email_sends_type_sent_idx" ON "notification_email_sends" USING btree ("type","sent_at");
--> statement-breakpoint
-- E-mail das notificações essenciais (#828, épica #910). Daqui para baixo,
-- escrito à mão. Só acrescenta tabela e funções, compatível com o código em
-- produção. A tabela é interna: só as funções (security definer) a tocam.
revoke all on table public.notification_email_sends from authenticated, anon;
--> statement-breakpoint
-- O que pode virar e-mail agora. Regras:
-- - Moderação (aviso, sanção e resultado da contestação): aviso de conta, fixo.
--   Vale para todas as idades, sem data de nascimento e conta banida. Sai das
--   notificações dos últimos 7 dias, lidas ou não.
-- - Pedido de seguir: sai do pedido ainda pendente (não da notificação, para o
--   canal do app não desligar o e-mail) das últimas 24 horas. Só com data de
--   nascimento e 18 anos ou mais, sem banimento, sem bloqueio, com quem pediu
--   sem restrição e com o e-mail deste tipo ligado. Um por pessoa a cada 24
--   horas. O teto do tipo é conferido na reserva.
-- Nos dois casos: e-mail confirmado, conta não apagada nem anônima, e origem
-- ainda não enviada. Interna.
create function app.notification_email_eligible(p_only_user uuid)
returns table (
  user_id uuid,
  email text,
  type text,
  source_id uuid,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.email::text, n.type, n.id, n.created_at
  from public.notifications n
  join auth.users u on u.id = n.user_id
  where n.type in ('moderation_notice', 'moderation_sanction', 'contest_outcome')
    and n.created_at > now() - interval '7 days'
    and u.email is not null
    and u.email_confirmed_at is not null
    and u.deleted_at is null
    and coalesce(u.is_anonymous, false) = false
    and (p_only_user is null or u.id = p_only_user)
    and not exists (
      select 1 from public.notification_email_sends s
      where s.user_id = u.id and s.type = n.type and s.source_id = n.id
    )
  union all
  (
    select distinct on (f.followee_id)
      u.id, u.email::text, 'follow_request'::text, f.follower_id, f.created_at
    from public.follows f
    join auth.users u on u.id = f.followee_id
    join public.account_privacy a on a.user_id = u.id
    where f.status = 'requested'
      and f.created_at > now() - interval '24 hours'
      and u.email is not null
      and u.email_confirmed_at is not null
      and u.deleted_at is null
      and coalesce(u.is_anonymous, false) = false
      and (u.banned_until is null or u.banned_until <= now())
      and a.birth_date <= (current_date - interval '18 years')::date
      and (p_only_user is null or u.id = p_only_user)
      and app.restriction_of(f.followee_id) is distinct from 'banned'
      and app.restriction_of(f.follower_id) is null
      and not app.blocked_between(f.followee_id, f.follower_id)
      and not exists (
        select 1 from public.notification_preferences p
        where p.user_id = u.id and p.type = 'follow_request'
          and p.channel = 'email' and not p.enabled
      )
      -- Quem se descadastrou dos avisos (0085) só recebe se tiver ligado
      -- este e-mail de propósito.
      and (
        not exists (
          select 1 from public.email_preferences e
          where e.user_id = u.id and not e.announcements
        )
        or exists (
          select 1 from public.notification_preferences p
          where p.user_id = u.id and p.type = 'follow_request'
            and p.channel = 'email' and p.enabled
        )
      )
      and not exists (
        select 1 from public.notification_email_sends s
        where s.user_id = u.id and s.type = 'follow_request'
          and (s.source_id = f.follower_id
            or s.sent_at > now() - interval '24 hours')
      )
    order by f.followee_id, f.created_at
  )
$$;
--> statement-breakpoint
revoke all on function app.notification_email_eligible(uuid)
  from public, anon, authenticated, flomo_app;
--> statement-breakpoint
-- Quantos e-mails ainda podem sair pelo teto do pedido de seguir: 50 em 24
-- horas, para sobrar cota de envio para cadastro e senha. Interna.
create function app.notification_email_follow_quota()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(50 - count(*), 0)::integer
  from public.notification_email_sends
  where type = 'follow_request' and sent_at > now() - interval '24 hours'
$$;
--> statement-breakpoint
revoke all on function app.notification_email_follow_quota()
  from public, anon, authenticated, flomo_app;
--> statement-breakpoint
-- Quantos e-mails sairiam agora (ensaio, sem gravar nada).
create function app.notification_email_pending_count(p_only_user uuid default null)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (
    count(*) filter (where e.type <> 'follow_request')
    + least(
        count(*) filter (where e.type = 'follow_request'),
        app.notification_email_follow_quota()
      )
  )::integer
  from app.notification_email_eligible(p_only_user) e
$$;
--> statement-breakpoint
-- Reserva um lote: grava o registro ANTES de o e-mail sair e devolve só o que
-- foi gravado agora. A moderação vai na frente. A trava (advisory lock da
-- transação) impede que duas execuções juntas passem do teto ou do limite por
-- pessoa. Apaga registros com mais de 90 dias, como as notificações.
create function app.notification_email_claim(
  p_limit integer,
  p_only_user uuid default null
)
returns table (user_id uuid, email text, type text, source_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform pg_advisory_xact_lock(hashtextextended('notification_email_claim', 828));
  delete from public.notification_email_sends s
    where s.sent_at < now() - interval '90 days';
  return query
    with eligible as (
      select e.*,
        row_number() over (
          partition by e.type = 'follow_request' order by e.created_at, e.user_id
        ) as position
      from app.notification_email_eligible(p_only_user) e
    ), picked as (
      select e.user_id, e.email, e.type, e.source_id
      from eligible e
      where e.type <> 'follow_request'
        or e.position <= app.notification_email_follow_quota()
      order by e.type = 'follow_request', e.created_at, e.user_id
      limit greatest(least(p_limit, 200), 0)
    ), claimed as (
      insert into public.notification_email_sends as s (user_id, type, source_id)
      select p.user_id, p.type, p.source_id from picked p
      on conflict do nothing
      returning s.user_id, s.type, s.source_id
    )
    select p.user_id, p.email, p.type, p.source_id
    from picked p
    join claimed c using (user_id, type, source_id);
end;
$$;
--> statement-breakpoint
-- Desfaz a reserva de quem não recebeu (o envio falhou).
create function app.notification_email_release(
  p_user_id uuid,
  p_type text,
  p_source_id uuid
)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.notification_email_sends
  where user_id = p_user_id and type = p_type and source_id = p_source_id
$$;
--> statement-breakpoint
-- Preferência do canal de e-mail da pessoa logada (sem linha = ligado).
create function app.notification_email_preferences_get()
returns table (type text, enabled boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if app.current_user_id() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  return query
    select p.type, p.enabled from public.notification_preferences p
    where p.user_id = app.current_user_id() and p.channel = 'email';
end;
$$;
--> statement-breakpoint
-- Só o pedido de seguir tem e-mail desligável. Os de moderação são fixos e os
-- demais tipos não têm e-mail: recusa (22023).
create function app.notification_email_preference_set(
  p_type text,
  p_enabled boolean
)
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
  if p_enabled is null or p_type is distinct from 'follow_request' then
    raise exception 'invalid preference' using errcode = '22023';
  end if;
  insert into public.notification_preferences (user_id, type, channel, enabled)
  values (v_user, p_type, 'email', p_enabled)
  on conflict (user_id, type, channel)
  do update set enabled = excluded.enabled, updated_at = now();
end;
$$;
--> statement-breakpoint
-- Descadastro pelo link do e-mail, sem sessão: a identidade vem do token
-- assinado, conferido pelo servidor. Devolve falso se a conta não existe mais.
create function app.notification_email_opt_out(p_user_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with changed as (
    insert into public.notification_preferences
      (user_id, type, channel, enabled)
    select p.id, 'follow_request', 'email', false
    from public.profiles p where p.id = p_user_id
    on conflict (user_id, type, channel)
    do update set enabled = false, updated_at = now()
    returning 1
  )
  select exists (select 1 from changed)
$$;
--> statement-breakpoint
revoke all on function app.notification_email_pending_count(uuid)
  from public, anon, authenticated;
--> statement-breakpoint
revoke all on function app.notification_email_claim(integer, uuid)
  from public, anon, authenticated;
--> statement-breakpoint
revoke all on function app.notification_email_release(uuid, text, uuid)
  from public, anon, authenticated;
--> statement-breakpoint
revoke all on function app.notification_email_opt_out(uuid)
  from public, anon, authenticated;
--> statement-breakpoint
revoke all on function app.notification_email_preferences_get()
  from public, anon;
--> statement-breakpoint
revoke all on function app.notification_email_preference_set(text, boolean)
  from public, anon;
--> statement-breakpoint
grant execute on function app.notification_email_pending_count(uuid) to flomo_app;
--> statement-breakpoint
grant execute on function app.notification_email_claim(integer, uuid) to flomo_app;
--> statement-breakpoint
grant execute on function app.notification_email_release(uuid, text, uuid)
  to flomo_app;
--> statement-breakpoint
grant execute on function app.notification_email_opt_out(uuid) to flomo_app;
--> statement-breakpoint
grant execute on function app.notification_email_preferences_get()
  to authenticated;
--> statement-breakpoint
grant execute on function app.notification_email_preference_set(text, boolean)
  to authenticated;
