-- #859 (epica #88): consultas do detalhe das Estatisticas. So funcoes e
-- grants, sem tabela nem indice novo. Mesmas regras da 0078: so o historico
-- do proprio usuario (app.current_user_id()), fuso America/Sao_Paulo, titulos
-- na biblioteca e nao ocultos, origem `app` ou `imported`, janela inclusiva
-- pelo balde de p_from e ate p_to (nulo = sem limite).

-- Distribuicao das notas (meias estrelas, 1 a 10) por tipo e origem.
create or replace function app.stats_ratings_by_type(
  p_bucket text,
  p_from date,
  p_to date
)
returns table (
  source_group text,
  is_movie boolean,
  half_stars smallint,
  total integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select ev.source_group, ev.is_movie, ev.half_stars, count(*)::integer
  from app.stats_events(p_bucket) ev
  where ev.fits
    and ev.half_stars is not null
    and (p_from is null or ev.bucket_start >= date_trunc(p_bucket, p_from)::date)
    and (p_to is null or ev.bucket_start <= p_to)
  group by ev.source_group, ev.is_movie, ev.half_stars
  order by ev.source_group, ev.is_movie, ev.half_stars
$$;
--> statement-breakpoint
revoke execute on function app.stats_ratings_by_type(text, date, date) from public, anon;
--> statement-breakpoint
grant execute on function app.stats_ratings_by_type(text, date, date) to authenticated;
--> statement-breakpoint

-- Generos mais vistos: titulos distintos vistos na janela, por tipo (serie
-- conta pelos episodios vistos, filme pelo filme), origem e genero do
-- catalogo. Um titulo com varios generos conta em todos. Devolve todos os
-- generos; a tela corta no maior e soma as origens conforme o interruptor.
create or replace function app.stats_genres(
  p_bucket text,
  p_from date,
  p_to date
)
returns table (
  source_group text,
  is_movie boolean,
  genre_id uuid,
  genre_name text,
  total integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    ev.source_group,
    ev.is_movie,
    g.id,
    g.name,
    count(distinct ev.title_id)::integer
  from app.stats_events(p_bucket) ev
  join public.title_genres tg on tg.title_id = ev.title_id
  join public.genres g on g.id = tg.genre_id
  where ev.fits
    and (p_from is null or ev.bucket_start >= date_trunc(p_bucket, p_from)::date)
    and (p_to is null or ev.bucket_start <= p_to)
  group by ev.source_group, ev.is_movie, g.id, g.name
  order by ev.source_group, ev.is_movie, 5 desc, g.name
$$;
--> statement-breakpoint
revoke execute on function app.stats_genres(text, date, date) from public, anon;
--> statement-breakpoint
grant execute on function app.stats_genres(text, date, date) to authenticated;
