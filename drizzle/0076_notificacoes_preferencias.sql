CREATE TABLE "notification_preferences" (
	"user_id" uuid NOT NULL,
	"type" text NOT NULL,
	"channel" text DEFAULT 'in_app' NOT NULL,
	"enabled" boolean NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_preferences_pk" PRIMARY KEY("user_id","type","channel"),
	CONSTRAINT "notification_preferences_type_format" CHECK ("notification_preferences"."type" ~ '^[a-z][a-z_]{0,39}$'),
	CONSTRAINT "notification_preferences_channel" CHECK ("notification_preferences"."channel" in ('in_app', 'email'))
);
--> statement-breakpoint
ALTER TABLE "notification_preferences" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "notification_preferences_select_own" ON "notification_preferences" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("notification_preferences"."user_id" = (select app.current_user_id()));
--> statement-breakpoint
-- Tudo abaixo da última policy foi escrito à mão (#825, épica #87). Só
-- acrescenta a tabela de preferências e funções; troca o corpo de
-- `app.notification_create` (mesma assinatura) para respeitar a preferência.
-- Compatível com o código em produção: sem linha de preferência tudo segue
-- ligado, como hoje.
-- Privilégios (#98): a pessoa só lê as próprias linhas; escreve só pela função.
revoke all on table public.notification_preferences from anon;
--> statement-breakpoint
revoke insert, update, delete on table public.notification_preferences from authenticated;
--> statement-breakpoint
grant select on table public.notification_preferences to authenticated;
--> statement-breakpoint
-- app.notification_preferences_get: as escolhas gravadas da pessoa logada, no
-- canal do app. Quem não tem linha para um tipo o recebe (padrão ligado); quem
-- completa o padrão é o código.
create function app.notification_preferences_get()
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
    where p.user_id = app.current_user_id() and p.channel = 'in_app';
end;
$$;
--> statement-breakpoint
revoke execute on function app.notification_preferences_get() from public, anon;
--> statement-breakpoint
grant execute on function app.notification_preferences_get() to authenticated;
--> statement-breakpoint
-- app.notification_preference_set: liga ou desliga um tipo no app. Recusa
-- (22023) os tipos fixos (avisos e sanções da moderação, retorno da denúncia,
-- resultado da contestação), mesmo chamando direto. O banco não conhece a lista
-- dos opcionais (fica em contracts/, como a dos tipos); para ninguém encher a
-- tabela com tipos inventados, cada pessoa tem no máximo 50 escolhas.
create function app.notification_preference_set(p_type text, p_enabled boolean)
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
  if p_enabled is null or p_type is null or p_type !~ '^[a-z][a-z_]{0,39}$' then
    raise exception 'invalid preference' using errcode = '22023';
  end if;
  if p_type in ('moderation_notice', 'moderation_sanction', 'report_outcome', 'contest_outcome') then
    raise exception 'fixed notification type' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.notification_preferences
    where user_id = v_user and type = p_type and channel = 'in_app'
  ) and (
    select count(*) from public.notification_preferences where user_id = v_user
  ) >= 50 then
    raise exception 'too many preferences' using errcode = '22023';
  end if;
  insert into public.notification_preferences as p (user_id, type, channel, enabled)
  values (v_user, p_type, 'in_app', p_enabled)
  on conflict (user_id, type, channel)
  do update set enabled = excluded.enabled, updated_at = now();
end;
$$;
--> statement-breakpoint
revoke execute on function app.notification_preference_set(text, boolean) from public, anon;
--> statement-breakpoint
grant execute on function app.notification_preference_set(text, boolean) to authenticated;
--> statement-breakpoint
-- app.notification_create: igual à da 0074, com um passo a mais: quem desligou
-- o tipo no app não recebe a notificação (devolve null, como nos outros casos
-- em que não se cria). Os tipos fixos nunca têm preferência gravada.
create or replace function app.notification_create(
  p_user uuid,
  p_type text,
  p_actor uuid default null,
  p_target_type text default null,
  p_target_id uuid default null,
  p_group_key text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_user is null or p_user is not distinct from p_actor then
    return null;
  end if;
  if p_actor is not null and app.blocked_between(p_user, p_actor) then
    return null;
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    return null;
  end if;
  if exists (
    select 1 from public.notification_preferences np
    where np.user_id = p_user and np.type = p_type
      and np.channel = 'in_app' and not np.enabled
  ) then
    return null;
  end if;
  delete from public.notifications n
    where n.user_id = p_user and n.created_at < now() - interval '90 days';
  insert into public.notifications as n
    (user_id, type, actor_id, actor_ids, target_type, target_id, group_key)
  values (
    p_user, p_type, p_actor,
    case when p_actor is null then '{}'::uuid[] else array[p_actor] end,
    p_target_type, p_target_id, p_group_key
  )
  on conflict (user_id, group_key)
    where read_at is null and group_key is not null
  do update set
    actor_ids = case
      when cardinality(n.actor_ids) >= 100 then n.actor_ids
      else n.actor_ids || excluded.actor_id
    end,
    actor_id = excluded.actor_id,
    created_at = now()
  where excluded.actor_id is not null
    and not (excluded.actor_id = any (n.actor_ids))
  returning n.id into v_id;
  return v_id;
end;
$$;
