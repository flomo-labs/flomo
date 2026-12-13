-- #562 (epica #88): consultas das Estatisticas. So funcoes e grants, sem
-- tabela nem indice novo. Todas leem so o historico do proprio usuario
-- (app.current_user_id()), no fuso America/Sao_Paulo, e contam so titulos que
-- estao na biblioteca e nao estao ocultos (mesma regra de app.profile_stats).
--
-- Origem: `app` = live e backfill (inclusive backfill com data); `imported` =
-- import_*. Balde = dia, mes ou ano. Precisao: exata e dia entram em qualquer
-- balde, mes so em balde mes ou ano, ano so em balde ano; o que nao cabe ou
-- nao tem data nao entra em balde (vira "sem data").

-- Auxiliar (so as funcoes abaixo a chamam): uma linha por visualizacao.
create or replace function app.stats_events(p_bucket text)
returns table (
  bucket_start date,
  fits boolean,
  source_group text,
  is_movie boolean,
  title_id uuid,
  episode_id uuid,
  minutes integer,
  half_stars smallint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_bucket is null or p_bucket not in ('day', 'month', 'year') then
    raise exception 'balde invalido: %', p_bucket using errcode = '22023';
  end if;
  return query
  select
    case
      when f.fits
        then date_trunc(p_bucket, we.watched_at at time zone 'America/Sao_Paulo')::date
    end,
    f.fits,
    case when we.source in ('live', 'backfill') then 'app' else 'imported' end,
    we.episode_id is null,
    we.title_id,
    we.episode_id,
    case
      when we.episode_id is null then coalesce(t.runtime, 0)
      else coalesce(e.runtime, t.runtime, 0)
    end::integer,
    we.rating_half_stars
  from public.watch_events we
  join public.user_titles ut
    on ut.user_id = we.user_id and ut.title_id = we.title_id and not ut.hidden
  join public.titles t on t.id = we.title_id
  left join public.episodes e on e.id = we.episode_id
  cross join lateral (
    select we.watched_at is not null
      and case p_bucket
        when 'day' then we.watched_at_precision in ('exact', 'day')
        when 'month' then we.watched_at_precision in ('exact', 'day', 'month')
        else true
      end as fits
  ) f
  where we.user_id = app.current_user_id()
    and (we.source in ('live', 'backfill') or we.source like 'import\_%')
    and (we.episode_id is not null or t.media_type = 'movie');
end
$$;
--> statement-breakpoint
revoke execute on function app.stats_events(text) from public, anon, authenticated;
--> statement-breakpoint

-- Serie por balde e origem; cada visualizacao conta (rever incluido). Janela
-- inclusiva pelo balde de p_from e ate p_to; nulo = sem limite.
create or replace function app.stats_series(
  p_bucket text,
  p_from date,
  p_to date
)
returns table (
  bucket_start date,
  source_group text,
  episodes integer,
  movies integer,
  minutes bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    ev.bucket_start,
    ev.source_group,
    count(*) filter (where not ev.is_movie)::integer,
    count(*) filter (where ev.is_movie)::integer,
    coalesce(sum(ev.minutes), 0)::bigint
  from app.stats_events(p_bucket) ev
  where ev.fits
    and (p_from is null or ev.bucket_start >= date_trunc(p_bucket, p_from)::date)
    and (p_to is null or ev.bucket_start <= p_to)
  group by ev.bucket_start, ev.source_group
  order by ev.bucket_start, ev.source_group
$$;
--> statement-breakpoint
revoke execute on function app.stats_series(text, date, date) from public, anon;
--> statement-breakpoint
grant execute on function app.stats_series(text, date, date) to authenticated;
--> statement-breakpoint

-- Resumo: por periodo (`current`, `previous`, `undated`) e origem. Itens
-- unicos de episodios e filmes, minutos somando toda visualizacao, notas
-- (quantidade e soma de meias estrelas). `previous` so vem quando
-- p_prev_to nao e nulo. `undated` ignora a janela: tudo o que nao cabe no balde.
create or replace function app.stats_summary(
  p_bucket text,
  p_from date,
  p_to date,
  p_prev_from date,
  p_prev_to date
)
returns table (
  period text,
  source_group text,
  episodes integer,
  movies integer,
  minutes bigint,
  ratings_count integer,
  half_stars_sum bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with tagged as (
    select
      ev.*,
      case
        when not ev.fits then 'undated'
        when (p_from is null or ev.bucket_start >= date_trunc(p_bucket, p_from)::date)
          and (p_to is null or ev.bucket_start <= p_to) then 'current'
        when p_prev_to is not null
          and (p_prev_from is null or ev.bucket_start >= date_trunc(p_bucket, p_prev_from)::date)
          and ev.bucket_start <= p_prev_to then 'previous'
      end as period
    from app.stats_events(p_bucket) ev
  )
  select
    tg.period,
    tg.source_group,
    count(distinct tg.episode_id)::integer,
    count(distinct tg.title_id) filter (where tg.is_movie)::integer,
    coalesce(sum(tg.minutes), 0)::bigint,
    count(tg.half_stars)::integer,
    coalesce(sum(tg.half_stars), 0)::bigint
  from tagged tg
  where tg.period is not null
  group by tg.period, tg.source_group
  order by tg.period, tg.source_group
$$;
--> statement-breakpoint
revoke execute on function app.stats_summary(text, date, date, date, date) from public, anon;
--> statement-breakpoint
grant execute on function app.stats_summary(text, date, date, date, date) to authenticated;
--> statement-breakpoint

-- Distribuicao das notas (meias estrelas, 1 a 10) da janela, por origem.
create or replace function app.stats_ratings(
  p_bucket text,
  p_from date,
  p_to date
)
returns table (
  source_group text,
  half_stars smallint,
  total integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select ev.source_group, ev.half_stars, count(*)::integer
  from app.stats_events(p_bucket) ev
  where ev.fits
    and ev.half_stars is not null
    and (p_from is null or ev.bucket_start >= date_trunc(p_bucket, p_from)::date)
    and (p_to is null or ev.bucket_start <= p_to)
  group by ev.source_group, ev.half_stars
  order by ev.source_group, ev.half_stars
$$;
--> statement-breakpoint
revoke execute on function app.stats_ratings(text, date, date) from public, anon;
--> statement-breakpoint
grant execute on function app.stats_ratings(text, date, date) to authenticated;
--> statement-breakpoint

-- Biblioteca por situacao (estado atual, sem ocultos).
create or replace function app.stats_library()
returns table (status text, total integer)
language sql
stable
security definer
set search_path = ''
as $$
  select ut.status, count(*)::integer
  from public.user_titles ut
  where ut.user_id = app.current_user_id() and not ut.hidden
  group by ut.status
  order by ut.status
$$;
--> statement-breakpoint
revoke execute on function app.stats_library() from public, anon;
--> statement-breakpoint
grant execute on function app.stats_library() to authenticated;
--> statement-breakpoint

-- Primeiro dia com data (qualquer precisao) no fuso do usuario: base da media
-- por dia em "Tudo". Nulo sem registro com data.
create or replace function app.stats_first_day()
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select min((we.watched_at at time zone 'America/Sao_Paulo')::date)
  from public.watch_events we
  join public.user_titles ut
    on ut.user_id = we.user_id and ut.title_id = we.title_id and not ut.hidden
  where we.user_id = app.current_user_id() and we.watched_at is not null
$$;
--> statement-breakpoint
revoke execute on function app.stats_first_day() from public, anon;
--> statement-breakpoint
grant execute on function app.stats_first_day() to authenticated;
