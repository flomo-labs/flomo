-- Acesso antecipado por usuário (#449), parte 2: resgate de código de convite,
-- liberação por e-mail, limite de tentativas e ajustes da revisão da 0042
-- (que já pode estar aplicada, por isso nada dela é editado). Só acrescenta:
-- duas tabelas internas novas, funções e um gatilho novo; as três policies
-- abaixo só ficam mais restritas (quem cria ou decide passa a constar como
-- autor). Nenhuma tela nem rota chama as funções ainda; compatível com o código
-- em produção.
--
-- Sem nenhuma linha em `early_access_limits`, o resgate é recusado (falha
-- fechada, EA002): é preciso gravar os valores em cada ambiente por SQL.
--
-- Tudo abaixo do último ALTER POLICY foi escrito à mão.
CREATE TABLE "early_access_attempts" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "early_access_attempts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "early_access_limits" (
	"window_seconds" integer PRIMARY KEY NOT NULL,
	"max_count" integer NOT NULL,
	CONSTRAINT "early_access_limits_window_positive" CHECK ("early_access_limits"."window_seconds" > 0),
	CONSTRAINT "early_access_limits_max_positive" CHECK ("early_access_limits"."max_count" > 0)
);
--> statement-breakpoint
ALTER TABLE "early_access_limits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "early_access_attempts" ADD CONSTRAINT "early_access_attempts_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "early_access_attempts_user_created_idx" ON "early_access_attempts" USING btree ("user_id","created_at");--> statement-breakpoint
ALTER POLICY "early_access_codes_admin_insert" ON "early_access_codes" TO authenticated WITH CHECK ((select app.is_admin()) and "early_access_codes"."used_count" = 0 and "early_access_codes"."created_by" = (select app.current_user_id()));--> statement-breakpoint
ALTER POLICY "early_access_members_admin_insert" ON "early_access_members" TO authenticated WITH CHECK ((select app.is_admin()) and "early_access_members"."granted_by" = (select app.current_user_id()));--> statement-breakpoint
ALTER POLICY "early_access_requests_admin_update" ON "early_access_requests" TO authenticated USING ((select app.is_admin()) and "early_access_requests"."user_id" <> (select app.current_user_id())) WITH CHECK ((select app.is_admin()) and "early_access_requests"."user_id" <> (select app.current_user_id()) and "early_access_requests"."decided_by" = (select app.current_user_id()));

--> statement-breakpoint
-- Tabelas internas: só as funções security definer leem e gravam.
revoke all on table public.early_access_limits from authenticated, anon;
--> statement-breakpoint
revoke all on table public.early_access_attempts from authenticated, anon;
--> statement-breakpoint
-- Resgate de código de convite. Recebe o SHA-256 (hexadecimal) do código, já
-- normalizado pelo app. Resposta genérica: código inexistente, desativado,
-- vencido ou esgotado dão todos `false`. Quem já está no programa recebe
-- `true` sem gastar uso. Acima do limite: EA001; sem limite configurado: EA002.
-- A trava por usuário (advisory lock) e o `for update` no código impedem que
-- pedidos simultâneos passem do limite de tentativas ou de usos.
create function app.early_access_redeem(p_code_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  v_limit record;
  v_longest integer;
  v_code uuid;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 449));

  select max(window_seconds) into v_longest from public.early_access_limits;
  if v_longest is null then
    raise exception 'early access limit is not configured' using errcode = 'EA002';
  end if;
  for v_limit in select window_seconds, max_count from public.early_access_limits loop
    if (
      select count(*) from public.early_access_attempts a
      where a.user_id = v_user
        and a.created_at > now() - make_interval(secs => v_limit.window_seconds)
    ) >= v_limit.max_count then
      raise exception 'early access rate limit exceeded' using errcode = 'EA001';
    end if;
  end loop;
  delete from public.early_access_attempts a
  where a.user_id = v_user
    and a.created_at <= now() - make_interval(secs => v_longest);
  insert into public.early_access_attempts (user_id) values (v_user);

  if exists (select 1 from public.early_access_members m where m.user_id = v_user) then
    return true;
  end if;

  select c.id into v_code
  from public.early_access_codes c
  where c.code_hash = p_code_hash
    and c.active
    and c.used_count < c.max_uses
    and (c.expires_at is null or c.expires_at > now())
  for update;
  if v_code is null then
    return false;
  end if;

  insert into public.early_access_members (user_id, source) values (v_user, 'invite');
  update public.early_access_codes set used_count = used_count + 1 where id = v_code;
  insert into public.early_access_redemptions (code_id, user_id) values (v_code, v_user);
  return true;
end;
$$;
--> statement-breakpoint
revoke execute on function app.early_access_redeem(text) from public;
--> statement-breakpoint
grant execute on function app.early_access_redeem(text) to authenticated;
--> statement-breakpoint
-- Liberação por e-mail (só admin; a pessoa comum recebe 42501). Não diz se o
-- e-mail existe: sem conta, não faz nada e responde igual.
create function app.early_access_grant_by_email(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target uuid;
begin
  if not app.is_admin() then
    raise exception 'admin required' using errcode = '42501';
  end if;
  select u.id into v_target
  from auth.users u
  where lower(u.email) = lower(btrim(p_email))
  limit 1;
  if v_target is not null then
    insert into public.early_access_members (user_id, source, granted_by)
    values (v_target, 'manual', app.current_user_id())
    on conflict (user_id) do nothing;
  end if;
end;
$$;
--> statement-breakpoint
revoke execute on function app.early_access_grant_by_email(text) from public;
--> statement-breakpoint
grant execute on function app.early_access_grant_by_email(text) to authenticated;
--> statement-breakpoint
-- Auditoria das mudanças de estado das funcionalidades (a 0042 não cobria).
create function app.early_access_audit_features()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.early_access_audit (actor_id, action, ref)
    values (app.current_user_id(), 'feature_created', new.key || ':' || new.state);
  elsif tg_op = 'DELETE' then
    insert into public.early_access_audit (actor_id, action, ref)
    values (app.current_user_id(), 'feature_deleted', old.key);
  elsif new.state is distinct from old.state then
    insert into public.early_access_audit (actor_id, action, ref)
    values (
      app.current_user_id(),
      'feature_state_changed',
      new.key || ':' || old.state || '->' || new.state
    );
  end if;
  return null;
end;
$$;
--> statement-breakpoint
revoke execute on function app.early_access_audit_features() from public;
--> statement-breakpoint
create trigger early_access_features_audit
after insert or update or delete on public.early_access_features
for each row execute function app.early_access_audit_features();
--> statement-breakpoint
-- Remoção de membro pela exclusão da conta (cascata do perfil) não é
-- revogação: não registra, para a auditoria não mostrar revogação que não
-- houve.
create or replace function app.early_access_audit_members()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.early_access_audit (actor_id, action, target_user_id, ref)
    values (app.current_user_id(), 'member_added', new.user_id, new.source);
  elsif exists (select 1 from public.profiles p where p.id = old.user_id) then
    insert into public.early_access_audit (actor_id, action, target_user_id)
    values (app.current_user_id(), 'member_removed', old.user_id);
  end if;
  return null;
end;
$$;
--> statement-breakpoint
comment on function app.feature_enabled(text) is
  'Funcionalidade em estado `all` devolve true também sem usuário (visitante); hoje só `authenticated` tem execute.';
--> statement-breakpoint
-- Correção dos privilégios da 0042. Em projetos Supabase antigos (como o
-- `flomo-dev`), tabelas, sequências e funções novas do schema public já nascem
-- com privilégios padrão amplos para `anon` e `authenticated` (ex.: UPDATE em
-- nível de tabela), e um GRANT por coluna só soma a eles: não restringe nada.
-- Aqui se tira tudo e se concede de novo só o necessário, o que também vale
-- onde não há grant padrão (CI, projetos novos). A 0042 só concedeu, então o
-- REVOKE precisa vir antes dos GRANTs.
revoke all on table
  public.user_roles,
  public.early_access_features,
  public.early_access_members,
  public.early_access_requests,
  public.early_access_codes,
  public.early_access_redemptions,
  public.early_access_audit
from authenticated, anon;
--> statement-breakpoint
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
--> statement-breakpoint
-- Sequências das tabelas acima e das internas desta migration: só os
-- gatilhos e funções (security definer) inserem.
revoke all on sequence
  public.early_access_audit_id_seq,
  public.early_access_redemptions_id_seq,
  public.early_access_attempts_id_seq
from authenticated, anon;
--> statement-breakpoint
-- Funções: sem execute para `anon` (os grants padrão do Supabase o dariam) e
-- sem execute direto nos gatilhos.
revoke execute on function
  app.is_admin(),
  app.feature_enabled(text),
  app.early_access_audit_members(),
  app.early_access_audit_requests(),
  app.early_access_audit_codes(),
  app.early_access_audit_features(),
  app.early_access_redeem(text),
  app.early_access_grant_by_email(text)
from anon, authenticated;
--> statement-breakpoint
grant execute on function app.is_admin() to authenticated;
--> statement-breakpoint
grant execute on function app.feature_enabled(text) to authenticated;
--> statement-breakpoint
grant execute on function app.early_access_redeem(text) to authenticated;
--> statement-breakpoint
grant execute on function app.early_access_grant_by_email(text) to authenticated;
