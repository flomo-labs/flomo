-- Escrito à mão (#761, épica #758). Troca `app.library_of` (0064, que ainda não
-- foi para produção: só existe na branch da épica) para devolver também o
-- andamento das séries, decisão do Renato de 2026-12-11: `progress_pct`
-- (0 a 100, só em série; episódios regulares já lançados que a pessoa viu) e
-- `series_ended` (a série terminou ou foi cancelada). Só a porcentagem sai,
-- nunca a contagem de episódios, datas ou quais episódios foram vistos.
-- Mesma regra de permissão (`app.library_access`), mesmos argumentos e grants.
-- Muda o tipo de retorno, por isso `drop` e `create`.
drop function app.library_of(uuid, text, text, text, integer, timestamp with time zone, timestamp with time zone, uuid);
--> statement-breakpoint
create function app.library_of(
  p_owner uuid,
  p_locale text,
  p_media_type text default null,
  p_status text default null,
  p_limit integer default 60,
  p_cursor_sort timestamp with time zone default null,
  p_cursor_updated timestamp with time zone default null,
  p_cursor_title uuid default null
)
returns table (
  title_id uuid,
  media_type text,
  status text,
  title text,
  poster_path text,
  half_stars smallint,
  progress_pct smallint,
  series_ended boolean,
  cursor_sort text,
  cursor_updated text
)
language sql
stable
security definer
set search_path = ''
as $$
  with access as (
    select a.can_view, a.show_ratings from app.library_access(p_owner) a
  ),
  items as (
    select
      ut.title_id,
      t.media_type,
      ut.status,
      coalesce(tr.title, t.original_title) as title,
      tr.poster_path,
      case when (select show_ratings from access) then r.half_stars end as half_stars,
      coalesce(
        (select max(we.created_at) from public.watch_events we
         where we.user_id = ut.user_id and we.title_id = ut.title_id),
        '-infinity'::timestamptz
      ) as sort_at,
      case when t.media_type = 'tv' then (
        select case when q.released > 0
          then round(100.0 * q.seen / q.released)::smallint
          else 0::smallint end
        from (
          select
            count(*) as released,
            count(uep.episode_id) as seen
          from public.episodes e
          join public.seasons se on se.id = e.season_id
          left join public.user_episode_progress uep
            on uep.episode_id = e.id and uep.user_id = ut.user_id
          where se.title_id = ut.title_id
            and se.season_number > 0
            and (e.air_date is null
                 or e.air_date <= (now() at time zone 'utc')::date)
        ) q
      ) end as progress_pct,
      case when t.media_type = 'tv' then t.status in ('ended', 'canceled') end
        as series_ended,
      ut.updated_at
    from public.user_titles ut
    join public.titles t on t.id = ut.title_id
    left join public.title_translations tr
      on tr.title_id = t.id and tr.locale = p_locale
    left join public.ratings r
      on r.user_id = ut.user_id and r.title_id = ut.title_id
      and r.episode_id is null
    where ut.user_id = p_owner
      and not ut.hidden
      and (select can_view from access)
      and (p_media_type is null or t.media_type = p_media_type)
      and (p_status is null or ut.status = p_status)
  )
  select
    i.title_id, i.media_type, i.status, i.title, i.poster_path, i.half_stars,
    i.progress_pct, i.series_ended, i.sort_at::text, i.updated_at::text
  from items i
  where p_cursor_title is null
    or (i.sort_at, i.updated_at, i.title_id)
       < (p_cursor_sort, p_cursor_updated, p_cursor_title)
  order by i.sort_at desc, i.updated_at desc, i.title_id desc
  limit least(greatest(coalesce(p_limit, 60), 1), 100)
$$;;

--> statement-breakpoint
revoke all on function app.library_of(uuid, text, text, text, integer, timestamp with time zone, timestamp with time zone, uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.library_of(uuid, text, text, text, integer, timestamp with time zone, timestamp with time zone, uuid) to authenticated;
