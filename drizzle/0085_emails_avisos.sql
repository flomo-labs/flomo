CREATE TABLE "email_notice_sends" (
	"notice_id" text NOT NULL,
	"user_id" uuid NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "email_notice_sends_pk" PRIMARY KEY("notice_id","user_id"),
	CONSTRAINT "email_notice_sends_notice_id_format" CHECK ("email_notice_sends"."notice_id" ~ '^[a-z0-9][a-z0-9-]{0,63}$')
);
--> statement-breakpoint
ALTER TABLE "email_notice_sends" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "email_preferences" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"announcements" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "email_preferences" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "email_notice_sends" ADD CONSTRAINT "email_notice_sends_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_preferences" ADD CONSTRAINT "email_preferences_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- Escrito à mão (#783). Tabelas internas: nada para `authenticated` nem
-- `anon`, só as funções abaixo (security definer) as tocam, e só `flomo_app`
-- executa as funções. Só acrescenta tabelas e funções, compatível com o código
-- em produção.
revoke all on table public.email_notice_sends from authenticated, anon;
--> statement-breakpoint
revoke all on table public.email_preferences from authenticated, anon;
--> statement-breakpoint
-- Quem pode receber o aviso `p_notice_id`: conta criada antes de
-- `p_registered_before`, e-mail confirmado, conta não anônima, não banida,
-- com data de nascimento informada e 18 anos ou mais (sem e-mail de aviso a
-- menor nem a quem não informou a data), sem ter pedido para não receber e sem
-- ter recebido este aviso. `p_only_user` restringe a uma pessoa (teste do
-- primeiro envio). Interna: ninguém a executa fora das funções abaixo.
create or replace function app.email_notice_eligible(
  p_notice_id text,
  p_registered_before timestamptz,
  p_only_user uuid
)
returns table (user_id uuid, email text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.email::text
  from auth.users u
  join public.profiles p on p.id = u.id
  join public.account_privacy a on a.user_id = u.id
  where u.email is not null
    and u.email_confirmed_at is not null
    and u.deleted_at is null
    and coalesce(u.is_anonymous, false) = false
    and (u.banned_until is null or u.banned_until <= now())
    and u.created_at < p_registered_before
    and a.birth_date is not null
    and a.birth_date <= (current_date - interval '18 years')::date
    and (p_only_user is null or u.id = p_only_user)
    and not exists (
      select 1 from public.email_preferences e
      where e.user_id = u.id and not e.announcements
    )
    and not exists (
      select 1 from public.email_notice_sends s
      where s.notice_id = p_notice_id and s.user_id = u.id
    )
$$;
--> statement-breakpoint
revoke all on function app.email_notice_eligible(text, timestamptz, uuid)
  from public, anon, authenticated, flomo_app;
--> statement-breakpoint
-- Quantas pessoas ainda podem receber o aviso (ensaio, sem enviar nada).
create or replace function app.email_notice_pending_count(
  p_notice_id text,
  p_registered_before timestamptz,
  p_only_user uuid default null
)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from app.email_notice_eligible(p_notice_id, p_registered_before, p_only_user)
$$;
--> statement-breakpoint
-- Reserva um lote para envio: grava o registro de cada pessoa ANTES de o
-- e-mail sair, e só devolve quem teve o registro gravado agora. Duas
-- execuções ao mesmo tempo nunca reservam a mesma pessoa (chave primária).
create or replace function app.email_notice_claim(
  p_notice_id text,
  p_registered_before timestamptz,
  p_limit integer,
  p_only_user uuid default null
)
returns table (user_id uuid, email text)
language sql
security definer
set search_path = ''
as $$
  with picked as (
    select e.user_id, e.email
    from app.email_notice_eligible(p_notice_id, p_registered_before, p_only_user) e
    order by e.user_id
    limit greatest(least(p_limit, 200), 0)
  ), claimed as (
    insert into public.email_notice_sends (notice_id, user_id)
    select p_notice_id, picked.user_id from picked
    on conflict do nothing
    returning public.email_notice_sends.user_id
  )
  select picked.user_id, picked.email
  from picked
  join claimed on claimed.user_id = picked.user_id
$$;
--> statement-breakpoint
-- Desfaz a reserva de quem não recebeu (o envio falhou), para a próxima
-- execução tentar de novo.
create or replace function app.email_notice_release(
  p_notice_id text,
  p_user_id uuid
)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.email_notice_sends
  where notice_id = p_notice_id and user_id = p_user_id
$$;
--> statement-breakpoint
-- Registra o pedido de não receber avisos por e-mail. Devolve falso se a
-- conta não existe mais. Chamada pelo link de descadastro, sem sessão: a
-- identidade vem do token assinado, conferido pelo servidor.
create or replace function app.email_announcements_opt_out(p_user_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with changed as (
    insert into public.email_preferences (user_id, announcements, updated_at)
    select p.id, false, now() from public.profiles p where p.id = p_user_id
    on conflict (user_id) do update
      set announcements = false, updated_at = now()
    returning 1
  )
  select exists (select 1 from changed)
$$;
--> statement-breakpoint
revoke all on function app.email_notice_pending_count(text, timestamptz, uuid)
  from public, anon, authenticated;
--> statement-breakpoint
revoke all on function app.email_notice_claim(text, timestamptz, integer, uuid)
  from public, anon, authenticated;
--> statement-breakpoint
revoke all on function app.email_notice_release(text, uuid)
  from public, anon, authenticated;
--> statement-breakpoint
revoke all on function app.email_announcements_opt_out(uuid)
  from public, anon, authenticated;
--> statement-breakpoint
grant execute on function app.email_notice_pending_count(text, timestamptz, uuid)
  to flomo_app;
--> statement-breakpoint
grant execute on function app.email_notice_claim(text, timestamptz, integer, uuid)
  to flomo_app;
--> statement-breakpoint
grant execute on function app.email_notice_release(text, uuid) to flomo_app;
--> statement-breakpoint
grant execute on function app.email_announcements_opt_out(uuid) to flomo_app;
