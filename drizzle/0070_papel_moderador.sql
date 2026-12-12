-- Papel de moderador e permissões (#671, parte da moderação #89). Acrescenta o
-- valor `moderator` a `user_roles`, permissões por pessoa
-- (`moderator_permissions`), `app.is_moderator()` e `app.has_permission(...)`,
-- auditoria (`role_audit`) e as funções que atribuem e removem papel e
-- permissões. Compatível com o código em produção: tabelas novas e vazias,
-- funções novas, nenhuma tela chama nada ainda; a única mudança em algo
-- existente é a policy de leitura de `reports`, que passa de "admin" para
-- "admin ou moderador com a permissão `reports`" (quem já lia continua lendo).
--
-- Regras: um papel por pessoa. `admin` só por SQL, em cada ambiente, e vale
-- como todas as permissões. `moderator` só é atribuído ou removido por `admin`,
-- nunca em si mesmo. Permissões só são dadas e tiradas por `admin`, a quem é
-- moderador. O banco só confere o formato da chave da permissão: a lista válida
-- fica em `src/contracts/moderation.ts`, e permissão nova não pede migration.
-- O cliente não tem INSERT, UPDATE nem DELETE em `user_roles` nem em
-- `moderator_permissions`.
--
-- Os CREATE FUNCTION de is_moderator() e has_permission() ficam antes das
-- policies, que os usam; o resto abaixo do último CREATE POLICY foi escrito à
-- mão.
create function app.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles r
    where r.user_id = app.current_user_id() and r.role in ('admin', 'moderator')
  )
$$;
--> statement-breakpoint
-- plpgsql (e não sql): o corpo só é conferido na execução, e a tabela
-- `moderator_permissions` ainda não existe neste ponto da migration.
create function app.has_permission(p_key text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return exists (
    select 1 from public.user_roles r
    where r.user_id = app.current_user_id()
      and (
        r.role = 'admin'
        or (
          r.role = 'moderator'
          and exists (
            select 1 from public.moderator_permissions m
            where m.user_id = r.user_id and m.permission = p_key
          )
        )
      )
  );
end;
$$;
--> statement-breakpoint
revoke execute on function app.is_moderator(), app.has_permission(text)
  from public, anon;
--> statement-breakpoint
grant execute on function app.is_moderator(), app.has_permission(text)
  to authenticated;
--> statement-breakpoint
CREATE TABLE "moderator_permissions" (
	"user_id" uuid NOT NULL,
	"permission" text NOT NULL,
	"granted_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "moderator_permissions_user_id_permission_pk" PRIMARY KEY("user_id","permission"),
	CONSTRAINT "moderator_permissions_format" CHECK ("moderator_permissions"."permission" ~ '^[a-z][a-z_]{1,39}$')
);
--> statement-breakpoint
ALTER TABLE "moderator_permissions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "role_audit" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"actor_id" uuid,
	"action" text NOT NULL,
	"target_user_id" uuid NOT NULL,
	"role" text NOT NULL,
	"detail" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "role_audit" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_roles" DROP CONSTRAINT "user_roles_role";--> statement-breakpoint
ALTER TABLE "moderator_permissions" ADD CONSTRAINT "moderator_permissions_user_id_user_roles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user_roles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "role_audit_created_idx" ON "role_audit" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role" CHECK ("user_roles"."role" in ('admin', 'moderator'));--> statement-breakpoint
DROP POLICY "reports_select_own_or_admin" ON "reports" CASCADE;--> statement-breakpoint
CREATE POLICY "user_roles_admin_select" ON "user_roles" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select app.is_admin()));--> statement-breakpoint
CREATE POLICY "reports_select_own_or_moderator" ON "reports" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("reports"."reporter_id" = (select app.current_user_id()) or (select app.has_permission('reports')));--> statement-breakpoint
CREATE POLICY "moderator_permissions_select_own_or_admin" ON "moderator_permissions" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("moderator_permissions"."user_id" = (select app.current_user_id()) or (select app.is_admin()));--> statement-breakpoint
CREATE POLICY "role_audit_admin_select" ON "role_audit" AS PERMISSIVE FOR SELECT TO "authenticated" USING ((select app.is_admin()));
--> statement-breakpoint
-- Auditoria: o gatilho grava quem (actor_id; nulo = alteração direta no banco)
-- atribuiu ou removeu qual papel (ou permissão, em `detail`) de quem. Remoção por exclusão da conta
-- (cascata do perfil) não é revogação e não é registrada.
create function app.role_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.role_audit (actor_id, action, target_user_id, role)
    values (app.current_user_id(), 'role_assigned', new.user_id, new.role);
  elsif tg_op = 'UPDATE' then
    if new.role is distinct from old.role then
      insert into public.role_audit (actor_id, action, target_user_id, role)
      values (app.current_user_id(), 'role_changed', new.user_id, new.role);
    end if;
  elsif exists (select 1 from public.profiles p where p.id = old.user_id) then
    insert into public.role_audit (actor_id, action, target_user_id, role)
    values (app.current_user_id(), 'role_removed', old.user_id, old.role);
  end if;
  return null;
end;
$$;
--> statement-breakpoint
revoke execute on function app.role_audit_log() from public, anon, authenticated;
--> statement-breakpoint
create trigger user_roles_audit
after insert or update or delete on public.user_roles
for each row execute function app.role_audit_log();
--> statement-breakpoint
-- Permissões concedidas e revogadas. Perda por saída do papel (cascata) não é
-- registrada: o `role_removed` já cobre.
create function app.permission_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.role_audit (actor_id, action, target_user_id, role, detail)
    values (app.current_user_id(), 'permission_granted', new.user_id, 'moderator', new.permission);
  elsif exists (select 1 from public.user_roles r where r.user_id = old.user_id) then
    insert into public.role_audit (actor_id, action, target_user_id, role, detail)
    values (app.current_user_id(), 'permission_revoked', old.user_id, 'moderator', old.permission);
  end if;
  return null;
end;
$$;
--> statement-breakpoint
revoke execute on function app.permission_audit_log() from public, anon, authenticated;
--> statement-breakpoint
create trigger moderator_permissions_audit
after insert or delete on public.moderator_permissions
for each row execute function app.permission_audit_log();
--> statement-breakpoint
-- Atribui o papel de moderador por nome de usuário (só admin; quem não é admin
-- recebe 42501). Devolve 'ok' (atribuído, ou já era moderador), 'self' (ninguém
-- muda o próprio papel) ou 'not_found' (nome de usuário inexistente ou pessoa
-- com outro papel: nunca troca nem rebaixa um admin).
create function app.moderator_assign(p_handle text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target uuid;
  v_role text;
begin
  if not app.is_admin() then
    raise exception 'admin required' using errcode = '42501';
  end if;
  select p.id into v_target
  from public.profiles p
  where p.handle = lower(btrim(p_handle));
  if v_target is null then
    return 'not_found';
  end if;
  if v_target = app.current_user_id() then
    return 'self';
  end if;
  select r.role into v_role from public.user_roles r where r.user_id = v_target;
  if v_role is null then
    insert into public.user_roles (user_id, role) values (v_target, 'moderator');
    return 'ok';
  end if;
  return case when v_role = 'moderator' then 'ok' else 'not_found' end;
end;
$$;
--> statement-breakpoint
-- Remove o papel de moderador (só admin). Nunca remove `admin` (isso é por SQL)
-- nem o próprio papel ('self'). 'not_found' se a pessoa não é moderadora.
create function app.moderator_remove(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not app.is_admin() then
    raise exception 'admin required' using errcode = '42501';
  end if;
  if p_user_id = app.current_user_id() then
    return 'self';
  end if;
  delete from public.user_roles r
  where r.user_id = p_user_id and r.role = 'moderator';
  get diagnostics v_count = row_count;
  return case when v_count > 0 then 'ok' else 'not_found' end;
end;
$$;
--> statement-breakpoint
-- Dá uma permissão a um moderador (só admin; 42501 para os demais). 'ok' (já
-- ter a permissão também é 'ok'), 'invalid' (formato da chave) ou 'not_found'
-- (a pessoa não é moderadora).
create function app.moderator_grant(p_user_id uuid, p_permission text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not app.is_admin() then
    raise exception 'admin required' using errcode = '42501';
  end if;
  if p_permission is null or p_permission !~ '^[a-z][a-z_]{1,39}$' then
    return 'invalid';
  end if;
  if not exists (
    select 1 from public.user_roles r
    where r.user_id = p_user_id and r.role = 'moderator'
  ) then
    return 'not_found';
  end if;
  insert into public.moderator_permissions (user_id, permission, granted_by)
  values (p_user_id, p_permission, app.current_user_id())
  on conflict do nothing;
  return 'ok';
end;
$$;
--> statement-breakpoint
-- Tira uma permissão (só admin). 'ok' ou 'not_found' (a pessoa não a tinha).
create function app.moderator_revoke(p_user_id uuid, p_permission text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if not app.is_admin() then
    raise exception 'admin required' using errcode = '42501';
  end if;
  delete from public.moderator_permissions m
  where m.user_id = p_user_id and m.permission = p_permission;
  get diagnostics v_count = row_count;
  return case when v_count > 0 then 'ok' else 'not_found' end;
end;
$$;
--> statement-breakpoint
revoke execute on function
  app.moderator_assign(text), app.moderator_remove(uuid),
  app.moderator_grant(uuid, text), app.moderator_revoke(uuid, text)
  from public, anon;
--> statement-breakpoint
grant execute on function
  app.moderator_assign(text), app.moderator_remove(uuid),
  app.moderator_grant(uuid, text), app.moderator_revoke(uuid, text)
  to authenticated;
--> statement-breakpoint
-- Privilégios (#98): `user_roles` e `moderator_permissions` só com leitura (a
-- escrita é pelas funções acima); `role_audit` só leitura (a policy deixa só
-- admin); a sequência da auditoria é só do gatilho.
revoke all on table public.moderator_permissions, public.role_audit from anon;
--> statement-breakpoint
revoke insert, update, delete on table
  public.moderator_permissions, public.role_audit from authenticated;
--> statement-breakpoint
grant select on table public.moderator_permissions, public.role_audit to authenticated;
--> statement-breakpoint
revoke insert, update, delete on table public.user_roles from authenticated, anon;
--> statement-breakpoint
revoke all on sequence public.role_audit_id_seq from authenticated, anon;
