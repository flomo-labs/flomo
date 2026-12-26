-- Escrito à mão (#1052, épica #1049). Só acrescenta funções: `app.library_of`
-- (0067) continua como está até o código trocar. Leitura em partes da
-- biblioteca de outra pessoa: a visão geral (total e primeiros títulos por
-- tipo e situação) e uma página por cursor, com busca por parte do título.
-- A permissão é a de `app.library_access`, conferida em toda leitura, também
-- nos totais; ocultos nunca saem.

-- Uso interno: os títulos que quem está logado pode ver, só com o que ordena e
-- filtra. O andamento e a nota são calculados depois, só para o que sai.
create function app.library_of_keys(p_owner uuid, p_locale text, p_media_type text)
returns table (
  title_id uuid,
  media_type text,
  status text,
  title_status text,
  title text,
  original_title text,
  poster_path text,
  sort_at timestamp with time zone,
  updated_at timestamp with time zone
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    ut.title_id,
    t.media_type,
    ut.status,
    t.status,
    coalesce(tr.title, t.original_title),
    t.original_title,
    tr.poster_path,
    coalesce(
      (select max(we.created_at) from public.watch_events we
       where we.user_id = ut.user_id and we.title_id = ut.title_id),
      '-infinity'::timestamptz
    ),
    ut.updated_at
  from public.user_titles ut
  join public.titles t on t.id = ut.title_id
  left join public.title_translations tr
    on tr.title_id = t.id and tr.locale = p_locale
  where ut.user_id = p_owner
    and not ut.hidden
    and (select a.can_view from app.library_access(p_owner) a)
    and (p_media_type is null or t.media_type = p_media_type)
$$;
--> statement-breakpoint
-- Uso interno: porcentagem dos episódios regulares já lançados que a pessoa viu
-- (mesma conta de `app.library_of`).
create function app.library_of_progress(p_owner uuid, p_title uuid)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select case when count(*) > 0
    then round(100.0 * count(uep.episode_id) / count(*))::smallint
    else 0::smallint end
  from public.episodes e
  join public.seasons se on se.id = e.season_id
  left join public.user_episode_progress uep
    on uep.episode_id = e.id and uep.user_id = p_owner
  where se.title_id = p_title
    and se.season_number > 0
    and (e.air_date is null or e.air_date <= (now() at time zone 'utc')::date)
$$;
--> statement-breakpoint
create function app.library_of_overview(
  p_owner uuid,
  p_locale text,
  p_media_type text default null,
  p_per_group integer default 12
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
  total integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with ranked as (
    select
      k.*,
      row_number() over (
        partition by k.media_type, k.status
        order by k.sort_at desc, k.updated_at desc, k.title_id desc
      ) as position,
      count(*) over (partition by k.media_type, k.status) as total
    from app.library_of_keys(p_owner, p_locale, p_media_type) k
  )
  select
    i.title_id, i.media_type, i.status, i.title, i.poster_path,
    case when (select a.show_ratings from app.library_access(p_owner) a)
      then r.half_stars end,
    case when i.media_type = 'tv'
      then app.library_of_progress(p_owner, i.title_id) end,
    case when i.media_type = 'tv'
      then i.title_status in ('ended', 'canceled') end,
    i.total::integer
  from ranked i
  left join public.ratings r
    on r.user_id = p_owner and r.title_id = i.title_id and r.episode_id is null
  where i.position <= least(greatest(coalesce(p_per_group, 12), 1), 24)
  order by i.media_type, i.status, i.position
$$;
--> statement-breakpoint
create function app.library_of_page(
  p_owner uuid,
  p_locale text,
  p_media_type text default null,
  p_status text default null,
  p_query text default null,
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
  with term as (
    select nullif(app.fold_text(btrim(left(p_query, 100))), '') as q
  ),
  page as (
    select k.*
    from app.library_of_keys(p_owner, p_locale, p_media_type) k
    where (p_status is null or k.status = p_status)
      and (
        (select q from term) is null
        or strpos(app.fold_text(k.title), (select q from term)) > 0
        or strpos(app.fold_text(k.original_title), (select q from term)) > 0
      )
      and (
        p_cursor_title is null
        or (k.sort_at, k.updated_at, k.title_id)
           < (p_cursor_sort, p_cursor_updated, p_cursor_title)
      )
    order by k.sort_at desc, k.updated_at desc, k.title_id desc
    limit least(greatest(coalesce(p_limit, 60), 1), 100)
  )
  select
    i.title_id, i.media_type, i.status, i.title, i.poster_path,
    case when (select a.show_ratings from app.library_access(p_owner) a)
      then r.half_stars end,
    case when i.media_type = 'tv'
      then app.library_of_progress(p_owner, i.title_id) end,
    case when i.media_type = 'tv'
      then i.title_status in ('ended', 'canceled') end,
    i.sort_at::text, i.updated_at::text
  from page i
  left join public.ratings r
    on r.user_id = p_owner and r.title_id = i.title_id and r.episode_id is null
  order by i.sort_at desc, i.updated_at desc, i.title_id desc
$$;
--> statement-breakpoint
revoke all on function app.library_of_keys(uuid, text, text) from public, anon, authenticated;
--> statement-breakpoint
revoke all on function app.library_of_progress(uuid, uuid) from public, anon, authenticated;
--> statement-breakpoint
revoke all on function app.library_of_overview(uuid, text, text, integer) from public, anon;
--> statement-breakpoint
grant execute on function app.library_of_overview(uuid, text, text, integer) to authenticated;
--> statement-breakpoint
revoke all on function app.library_of_page(uuid, text, text, text, text, integer, timestamp with time zone, timestamp with time zone, uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.library_of_page(uuid, text, text, text, text, integer, timestamp with time zone, timestamp with time zone, uuid) to authenticated;
