-- Encontrar contas para sancionar sem denúncia (#963, parte da moderação #908).
-- Só acrescenta duas funções de leitura para quem tem `sanctions`: nenhuma
-- tabela, policy ou função existente muda, então o código em produção não é
-- afetado. Aplicar, desfazer e histórico são os da #801.
--
-- A policy de `profiles` esconde perfil privado e a busca de pessoas (#357)
-- esconde quem tem bloqueio. A moderação precisa alcançar essas contas, por
-- isso as funções são `security definer` e devolvem só o necessário para
-- identificar a conta e a restrição em vigor.
--
-- Escrita à mão (o drizzle-kit não gera funções).

-- app.moderation_account_find: a conta com este nome de usuário (exato, sem
-- diferenciar maiúsculas, com ou sem o `@` inicial). Não há busca por parte do
-- nome, para a função não listar contas. Nenhuma linha = não há conta.
-- `restriction`: 'banned', 'suspended' ou nulo; `ends_at` só na suspensão.
create function app.moderation_account_find(p_handle text)
returns table (
  user_id uuid,
  handle text,
  display_name text,
  avatar_url text,
  restriction text,
  ends_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_handle text := lower(regexp_replace(btrim(coalesce(p_handle, '')), '^@', ''));
begin
  if not app.has_permission('sanctions') then
    raise exception 'permission required' using errcode = '42501';
  end if;
  return query
    select p.id, p.handle, p.display_name, p.avatar_url, r.kind,
           case when r.kind = 'suspended' then (
             select max(s.ends_at) from public.account_sanctions s
             where s.user_id = p.id and s.kind = 'suspend'
               and s.lifted_at is null
           ) end
    from public.profiles p
    cross join lateral (select app.restriction_of(p.id) as kind) r
    -- A primeira condição usa o índice único do nome de usuário (sem `.` e
    -- `_`), e a segunda exige o nome exato.
    where replace(replace(p.handle, '.', ''), '_', '')
        = replace(replace(v_handle, '.', ''), '_', '')
      and p.handle = v_handle;
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_account_find(text) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_account_find(text) to authenticated;
--> statement-breakpoint
-- app.moderation_restricted_accounts: as contas com suspensão ou banimento em
-- vigor (uma linha por conta, banimento prevalece), da restrição aplicada há
-- menos tempo para a mais antiga. Advertência não restringe e não entra.
-- Paginada: até 100 por vez, a partir de `p_offset`.
create function app.moderation_restricted_accounts(
  p_limit integer,
  p_offset integer
)
returns table (
  user_id uuid,
  handle text,
  display_name text,
  avatar_url text,
  restriction text,
  ends_at timestamptz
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
  if p_offset is null or p_offset < 0 then
    raise exception 'invalid offset' using errcode = '22023';
  end if;
  return query
    select p.id, p.handle, p.display_name, p.avatar_url,
           case when a.banned then 'banned' else 'suspended' end,
           case when not a.banned then a.suspended_until end
    from (
      select s.user_id as id,
             bool_or(s.kind = 'ban') as banned,
             max(s.ends_at) as suspended_until,
             max(s.starts_at) as since
      from public.account_sanctions s
      where s.lifted_at is null
        and (s.kind = 'ban' or (s.kind = 'suspend' and s.ends_at > now()))
      group by s.user_id
    ) a
    join public.profiles p on p.id = a.id
    order by a.since desc, p.id
    limit p_limit offset p_offset;
end;
$$;
--> statement-breakpoint
revoke execute on function app.moderation_restricted_accounts(integer, integer) from public, anon;
--> statement-breakpoint
grant execute on function app.moderation_restricted_accounts(integer, integer) to authenticated;
