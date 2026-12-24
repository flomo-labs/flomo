-- Escrito à mão (#740). Lista os títulos que alguma biblioteca ainda usa e cujo
-- cache venceu, para a atualização diária das datas de lançamento. Só
-- acrescenta uma função; compatível com o código em produção.
--
-- security definer porque o app lê `user_titles` apenas sob o RLS de um
-- usuário, e a rotina diária não tem usuário. Só devolve a referência do
-- provedor (tipo e id externo), nunca quem tem o título. Só `flomo_app` executa.
-- Entram séries em Quero ver ou Assistindo e filmes em Quero ver, não ocultos,
-- que ainda podem mudar (série que não terminou nem foi cancelada, filme ainda
-- não lançado), sem cache ou com o cache vencido em `p_now`. Os mais atrasados
-- vêm primeiro.
create or replace function app.titles_due_for_refresh(
  p_provider text,
  p_now timestamptz,
  p_limit integer
)
returns table (media_type text, external_id text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.media_type, e.external_id
  from public.titles t
  join public.external_ids e
    on e.entity_id = t.id
   and e.entity_type = t.media_type
   and e.provider = p_provider
  left join public.provider_payloads p
    on p.provider = p_provider
   and p.resource = e.entity_type || '/' || e.external_id
  where (
      (t.media_type = 'tv' and t.status not in ('ended', 'canceled'))
      or (t.media_type = 'movie' and t.status <> 'released')
    )
    and (p.expires_at is null or p.expires_at <= p_now)
    and exists (
      select 1
      from public.user_titles ut
      where ut.title_id = t.id
        and not ut.hidden
        and (
          (t.media_type = 'tv' and ut.status in ('watchlist', 'watching'))
          or (t.media_type = 'movie' and ut.status = 'watchlist')
        )
    )
  order by p.expires_at asc nulls first, t.id
  limit greatest(least(p_limit, 500), 0)
$$;
--> statement-breakpoint
revoke all on function app.titles_due_for_refresh(text, timestamptz, integer)
  from public, anon, authenticated;
--> statement-breakpoint
grant execute on function app.titles_due_for_refresh(text, timestamptz, integer)
  to flomo_app;
