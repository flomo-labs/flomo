-- #1026: as Estatísticas passam a ler a nota atual do item (`ratings`), que é
-- onde o controle de nota do app grava. `watch_events.rating_half_stars` só é
-- preenchida pela importação (que também grava em `ratings`). Cada nota conta
-- uma vez por item, mesmo com várias visualizações ou duas origens. Mesmas
-- assinaturas da 0078 e da 0080, então os grants delas continuam valendo.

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
    r.half_stars
  from public.watch_events we
  join public.user_titles ut
    on ut.user_id = we.user_id and ut.title_id = we.title_id and not ut.hidden
  join public.titles t on t.id = we.title_id
  left join public.episodes e on e.id = we.episode_id
  -- A igualdade pelo item (e não `is not distinct from`) permite hash join.
  left join public.ratings r
    on r.user_id = we.user_id
    and r.title_id = we.title_id
    and coalesce(r.episode_id, r.title_id) = coalesce(we.episode_id, we.title_id)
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
  ),
  -- A nota é do item, então conta uma vez por período, na origem `app` se
  -- houver visualização do app (`app` ordena antes de `imported`).
  numbered as (
    select
      tg.*,
      row_number() over (
        partition by tg.period, coalesce(tg.episode_id, tg.title_id)
        order by tg.source_group
      ) as n
    from tagged tg
  )
  select
    tg.period,
    tg.source_group,
    count(distinct tg.episode_id)::integer,
    count(distinct tg.title_id) filter (where tg.is_movie)::integer,
    coalesce(sum(tg.minutes), 0)::bigint,
    count(tg.half_stars) filter (where tg.n = 1)::integer,
    coalesce(sum(tg.half_stars) filter (where tg.n = 1), 0)::bigint
  from numbered tg
  where tg.period is not null
  group by tg.period, tg.source_group
  order by tg.period, tg.source_group
$$;
--> statement-breakpoint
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
  select item.source_group, item.half_stars, count(*)::integer
  from (
    select distinct on (coalesce(ev.episode_id, ev.title_id))
      ev.source_group, ev.half_stars
    from app.stats_events(p_bucket) ev
    where ev.half_stars is not null
      -- "Tudo" (sem limites) inclui o que não tem data, como os totais.
      and (
        (p_from is null and p_to is null)
        or (
          ev.fits
          and (p_from is null or ev.bucket_start >= date_trunc(p_bucket, p_from)::date)
          and (p_to is null or ev.bucket_start <= p_to)
        )
      )
    order by coalesce(ev.episode_id, ev.title_id), ev.source_group
  ) item
  group by item.source_group, item.half_stars
  order by item.source_group, item.half_stars
$$;
--> statement-breakpoint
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
  select item.source_group, item.is_movie, item.half_stars, count(*)::integer
  from (
    select distinct on (coalesce(ev.episode_id, ev.title_id))
      ev.source_group, ev.is_movie, ev.half_stars
    from app.stats_events(p_bucket) ev
    where ev.half_stars is not null
      and (
        (p_from is null and p_to is null)
        or (
          ev.fits
          and (p_from is null or ev.bucket_start >= date_trunc(p_bucket, p_from)::date)
          and (p_to is null or ev.bucket_start <= p_to)
        )
      )
    order by coalesce(ev.episode_id, ev.title_id), ev.source_group
  ) item
  group by item.source_group, item.is_movie, item.half_stars
  order by item.source_group, item.is_movie, item.half_stars
$$;
