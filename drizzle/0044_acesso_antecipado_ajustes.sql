-- Acesso antecipado (#449), ajustes do code-review da 0043 (que já pode estar
-- aplicada, por isso nada dela é editado). Só troca o corpo de duas funções
-- (`create or replace` mantém os privilégios da 0043); sem tabela nova e sem
-- mudança de assinatura, então é compatível com o código em produção.
--
-- app.early_access_redeem:
-- - o hash recebido é normalizado (minúsculas, sem espaços nas pontas), para
--   hexadecimal em maiúsculas não dar `false` num código válido;
-- - quem não tem perfil (ainda ou mais) recebe `false`, e não um erro de chave
--   estrangeira ao registrar a tentativa.
-- app.early_access_grant_by_email:
-- - e-mail sem conta passa a deixar um registro de auditoria (sem o e-mail,
--   que é dado pessoal), para consulta repetida em lista aparecer.
create or replace function app.early_access_redeem(p_code_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  v_hash text := lower(btrim(p_code_hash));
  v_limit record;
  v_longest integer;
  v_code uuid;
begin
  if v_user is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_user) then
    return false;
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
  where c.code_hash = v_hash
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
create or replace function app.early_access_grant_by_email(p_email text)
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
  if v_target is null then
    insert into public.early_access_audit (actor_id, action)
    values (app.current_user_id(), 'grant_by_email_no_account');
  else
    insert into public.early_access_members (user_id, source, granted_by)
    values (v_target, 'manual', app.current_user_id())
    on conflict (user_id) do nothing;
  end if;
end;
$$;
