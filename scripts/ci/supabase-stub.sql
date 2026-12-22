-- Imitação mínima do Supabase para os testes de integração no CI, num
-- Postgres puro. NUNCA rodar no Supabase de verdade: lá tudo isto já existe.
-- Cobre só o que as migrations e os testes usam: os papéis anon,
-- authenticated e service_role, a tabela auth.users, a função auth.uid() e
-- o USAGE no schema public (sem grants padrão em tabelas novas, como o
-- Supabase desde 30/10/2026). O banco real pode
-- divergir, por isso `pnpm test:integration` no flomo-dev continua valendo.

do $$
begin
  if not exists (select from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end
$$;

-- O usuário das migrations e dos testes troca de papel com `set local role`.
grant anon, authenticated, service_role to current_user;

create schema if not exists auth;
grant usage on schema auth to anon, authenticated, service_role;

create table if not exists auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb,
  created_at timestamptz not null default now(),
  -- Colunas que o Supabase tem e as funções de e-mail (#783) consultam.
  email_confirmed_at timestamptz,
  deleted_at timestamptz,
  is_anonymous boolean not null default false,
  banned_until timestamptz
);

-- Mesma leitura do Supabase: o `sub` das claims do JWT da requisição.
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(
    coalesce(
      current_setting('request.jwt.claim.sub', true),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    ),
    ''
  )::uuid
$$;
grant execute on function auth.uid() to anon, authenticated, service_role;

-- Schema public como no Supabase atual (desde 30/10/2026): só o USAGE. Tabelas,
-- sequências e funções novas NÃO recebem grants padrão; cada migration precisa
-- conceder o que usa (AGENTS.md, "Grants on new tables"). Assim o CI pega a
-- tabela sem grant, como acontece num `supabase db reset` ou projeto novo.
grant usage on schema public to anon, authenticated, service_role;
