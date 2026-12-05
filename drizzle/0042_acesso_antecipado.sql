-- Acesso antecipado por usuário (#449), parte 1: só tabelas, papel de
-- administração, decisão de liberação e auditoria. Só acrescenta: tabelas
-- novas e vazias, três funções e gatilhos novos, mais os GRANTs (#98). Nenhuma
-- tela nem rota lê ou grava nelas ainda; funcionalidade sem linha em
-- `early_access_features` é tratada como desligada. Compatível com o código em
-- produção. Resgate de código e liberação por e-mail ficam na migration
-- seguinte (funções security definer e limite de tentativas).
--
-- O papel de administrador não tem policy de escrita: é concedido à mão, por
-- SQL, em cada ambiente (insert into public.user_roles ...), sem dado pessoal
-- no repositório.
--
-- O CREATE FUNCTION de app.is_admin() e tudo abaixo do último CREATE POLICY
-- foram escritos à mão (o drizzle-kit só gera o que está nas tabelas).
CREATE TABLE "early_access_audit" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"actor_id" uuid,
	"action" text NOT NULL,
	"target_user_id" uuid,
	"ref" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "early_access_audit" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "early_access_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code_hash" text NOT NULL,
	"max_uses" integer NOT NULL,
	"used_count" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "early_access_codes_code_hash_unique" UNIQUE("code_hash"),
	CONSTRAINT "early_access_codes_hash" CHECK ("early_access_codes"."code_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "early_access_codes_max_uses" CHECK ("early_access_codes"."max_uses" between 1 and 1000),
	CONSTRAINT "early_access_codes_used_count" CHECK ("early_access_codes"."used_count" between 0 and "early_access_codes"."max_uses")
);
--> statement-breakpoint
ALTER TABLE "early_access_codes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "early_access_features" (
	"key" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"state" text DEFAULT 'off' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "early_access_features_key" CHECK ("early_access_features"."key" ~ '^[a-z][a-z0-9-]{1,39}$'),
	CONSTRAINT "early_access_features_name" CHECK (char_length("early_access_features"."name") between 1 and 80),
	CONSTRAINT "early_access_features_description" CHECK ("early_access_features"."description" is null or char_length("early_access_features"."description") between 1 and 300),
	CONSTRAINT "early_access_features_state" CHECK ("early_access_features"."state" in ('off', 'early_access', 'all'))
);
--> statement-breakpoint
ALTER TABLE "early_access_features" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "early_access_members" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"granted_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "early_access_members_source" CHECK ("early_access_members"."source" in ('manual', 'request', 'invite'))
);
--> statement-breakpoint
ALTER TABLE "early_access_members" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "early_access_redemptions" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"code_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "early_access_redemptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "early_access_requests" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "early_access_requests_status" CHECK ("early_access_requests"."status" in ('pending', 'approved', 'denied')),
	CONSTRAINT "early_access_requests_decided" CHECK (("early_access_requests"."status" = 'pending') = ("early_access_requests"."decided_at" is null))
);
--> statement-breakpoint
ALTER TABLE "early_access_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "user_roles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"role" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_roles_role" CHECK ("user_roles"."role" in ('admin'))
);
--> statement-breakpoint
ALTER TABLE "user_roles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "early_access_members" ADD CONSTRAINT "early_access_members_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "early_access_redemptions" ADD CONSTRAINT "early_access_redemptions_code_id_early_access_codes_id_fk" FOREIGN KEY ("code_id") REFERENCES "public"."early_access_codes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "early_access_redemptions" ADD CONSTRAINT "early_access_redemptions_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "early_access_requests" ADD CONSTRAINT "early_access_requests_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "early_access_audit_created_idx" ON "early_access_audit" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "early_access_redemptions_code_idx" ON "early_access_redemptions" USING btree ("code_id");--> statement-breakpoint
-- Quem administra (security definer: lê user_roles sem depender da policy de
-- quem chama). Fica antes das policies, que a usam.
create function app.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = app.current_user_id() and r.role = 'admin'
  )
$$;
--> statement-breakpoint
revoke execute on function app.is_admin() from public;
--> statement-breakpoint
grant execute on function app.is_admin() to authenticated;
--> statement-breakpoint

CREATE POLICY "early_access_audit_admin_select" ON "early_access_audit" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select app.is_admin()));--> statement-breakpoint
CREATE POLICY "early_access_codes_admin_select" ON "early_access_codes" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select app.is_admin()));--> statement-breakpoint
CREATE POLICY "early_access_codes_admin_insert" ON "early_access_codes" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select app.is_admin()));--> statement-breakpoint
CREATE POLICY "early_access_codes_admin_update" ON "early_access_codes" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select app.is_admin())) WITH CHECK ((select app.is_admin()));--> statement-breakpoint
CREATE POLICY "early_access_features_admin_all" ON "early_access_features" AS PERMISSIVE FOR ALL TO "authenticated" USING ((select app.is_admin())) WITH CHECK ((select app.is_admin()));--> statement-breakpoint
CREATE POLICY "early_access_members_select_own_or_admin" ON "early_access_members" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("early_access_members"."user_id" = (select app.current_user_id()) or (select app.is_admin()));--> statement-breakpoint
CREATE POLICY "early_access_members_admin_insert" ON "early_access_members" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ((select app.is_admin()));--> statement-breakpoint
CREATE POLICY "early_access_members_admin_delete" ON "early_access_members" AS PERMISSIVE FOR DELETE TO "authenticated" USING ((select app.is_admin()));--> statement-breakpoint
CREATE POLICY "early_access_redemptions_admin_select" ON "early_access_redemptions" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select app.is_admin()));--> statement-breakpoint
CREATE POLICY "early_access_requests_select_own_or_admin" ON "early_access_requests" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("early_access_requests"."user_id" = (select app.current_user_id()) or (select app.is_admin()));--> statement-breakpoint
CREATE POLICY "early_access_requests_insert_own" ON "early_access_requests" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("early_access_requests"."user_id" = (select app.current_user_id()) and "early_access_requests"."status" = 'pending' and "early_access_requests"."decided_by" is null and "early_access_requests"."decided_at" is null);--> statement-breakpoint
CREATE POLICY "early_access_requests_admin_update" ON "early_access_requests" AS PERMISSIVE FOR UPDATE TO "authenticated" USING ((select app.is_admin()) and "early_access_requests"."user_id" <> (select app.current_user_id())) WITH CHECK ((select app.is_admin()) and "early_access_requests"."user_id" <> (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "user_roles_select_own" ON "user_roles" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("user_roles"."user_id" = (select app.current_user_id()));
--> statement-breakpoint
-- updated_at mantido pelo banco, com a mesma função de profiles.
create trigger early_access_features_set_updated_at
before update on public.early_access_features
for each row execute function app.set_updated_at();
--> statement-breakpoint
-- Decisão única: a funcionalidade está liberada para quem faz a requisição?
-- Desligada por padrão: chave inexistente, estado `off` e visitante dão false.
-- `all` vale para todos; `early_access` só para quem está no programa.
create function app.feature_enabled(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select case f.state
      when 'all' then true
      when 'early_access' then exists (
        select 1 from public.early_access_members m
        where m.user_id = app.current_user_id()
      )
      else false
    end
    from public.early_access_features f
    where f.key = p_key
  ), false)
$$;
--> statement-breakpoint
revoke execute on function app.feature_enabled(text) from public;
--> statement-breakpoint
grant execute on function app.feature_enabled(text) to authenticated;
--> statement-breakpoint
-- Auditoria: gatilhos security definer gravam quem fez o quê. `actor` é quem
-- fez a requisição (nulo em ações do sistema, como migrations e resgate).
create function app.early_access_audit_members()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.early_access_audit (actor_id, action, target_user_id, ref)
    values (app.current_user_id(), 'member_added', new.user_id, new.source);
  else
    insert into public.early_access_audit (actor_id, action, target_user_id)
    values (app.current_user_id(), 'member_removed', old.user_id);
  end if;
  return null;
end;
$$;
--> statement-breakpoint
create trigger early_access_members_audit
after insert or delete on public.early_access_members
for each row execute function app.early_access_audit_members();
--> statement-breakpoint
create function app.early_access_audit_requests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.early_access_audit (actor_id, action, target_user_id)
    values (app.current_user_id(), 'request_created', new.user_id);
  elsif new.status is distinct from old.status then
    insert into public.early_access_audit (actor_id, action, target_user_id, ref)
    values (app.current_user_id(), 'request_decided', new.user_id, new.status);
  end if;
  return null;
end;
$$;
--> statement-breakpoint
create trigger early_access_requests_audit
after insert or update on public.early_access_requests
for each row execute function app.early_access_audit_requests();
--> statement-breakpoint
create function app.early_access_audit_codes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.early_access_audit (actor_id, action, ref)
    values (app.current_user_id(), 'code_created', new.id::text);
  elsif new.active is distinct from old.active then
    insert into public.early_access_audit (actor_id, action, ref)
    values (
      app.current_user_id(),
      case when new.active then 'code_activated' else 'code_deactivated' end,
      new.id::text
    );
  end if;
  return null;
end;
$$;
--> statement-breakpoint
create trigger early_access_codes_audit
after insert or update on public.early_access_codes
for each row execute function app.early_access_audit_codes();
--> statement-breakpoint
revoke execute on function app.early_access_audit_members() from public;
--> statement-breakpoint
revoke execute on function app.early_access_audit_requests() from public;
--> statement-breakpoint
revoke execute on function app.early_access_audit_codes() from public;
--> statement-breakpoint
-- Privilégios (#98), só os comandos que as policies e o código usam. Anônimo
-- não toca. Papéis: leitura apenas, a concessão é por SQL. Auditoria e
-- resgates: leitura (quem escreve é o gatilho ou a função). Pedidos: a
-- pessoa cria o seu; quem administra decide (update). Códigos: sem delete.
grant select on table public.user_roles to authenticated;
--> statement-breakpoint
grant select, insert, update, delete on table public.early_access_features to authenticated;
--> statement-breakpoint
grant select, insert, delete on table public.early_access_members to authenticated;
--> statement-breakpoint
grant select, insert on table public.early_access_requests to authenticated;
--> statement-breakpoint
grant update (status, decided_by, decided_at) on table public.early_access_requests to authenticated;
--> statement-breakpoint
grant select, insert on table public.early_access_codes to authenticated;
--> statement-breakpoint
grant update (max_uses, expires_at, active) on table public.early_access_codes to authenticated;
--> statement-breakpoint
grant select on table public.early_access_redemptions to authenticated;
--> statement-breakpoint
grant select on table public.early_access_audit to authenticated;
