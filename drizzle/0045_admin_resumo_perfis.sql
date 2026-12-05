-- Administração (#450): quem administra precisa ver nome, nome de usuário e foto
-- de qualquer perfil (inclusive privado ou que bloqueou a pessoa) para saber a
-- quem está dando acesso. Só acrescenta uma função; sem tabela nova e sem mudar
-- nada existente, então é compatível com o código em produção.
--
-- app.admin_profile_summaries: security definer (lê além da RLS de `profiles`),
-- só para `app.is_admin()` (a pessoa comum recebe 42501). Devolve só o mínimo
-- (id, handle, nome exibido, foto): nunca bio, e-mail, país ou outros campos.
-- No máximo 200 ids por chamada (quem chama divide em lotes).
-- Moderação (#89) reaproveita trocando a checagem de papel.
create function app.admin_profile_summaries(p_ids uuid[])
returns table (id uuid, handle text, display_name text, avatar_url text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not app.is_admin() then
    raise exception 'admin required' using errcode = '42501';
  end if;
  if p_ids is null or cardinality(p_ids) > 200 then
    raise exception 'invalid ids' using errcode = '22023';
  end if;
  return query
    select p.id, p.handle, p.display_name, p.avatar_url
    from public.profiles p
    where p.id = any (p_ids);
end;
$$;
--> statement-breakpoint
revoke execute on function app.admin_profile_summaries(uuid[]) from public;
--> statement-breakpoint
revoke execute on function app.admin_profile_summaries(uuid[]) from anon;
--> statement-breakpoint
grant execute on function app.admin_profile_summaries(uuid[]) to authenticated;
