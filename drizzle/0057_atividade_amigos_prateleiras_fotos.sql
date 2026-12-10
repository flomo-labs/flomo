-- Escrito à mão (#723, ADR-005). `app.friend_shelf` passa a devolver também até
-- 3 amigos por título (os que assistiram mais recentemente), para as fotos
-- sobre o pôster. Só muda o formato de retorno de uma função ainda sem uso em
-- produção (a épica não foi à main); mesmas regras de visibilidade da 0056.
drop function app.friend_shelf(text, integer);
--> statement-breakpoint
create function app.friend_shelf(
  p_kind text,
  p_limit integer default 20
)
returns table (
  title_id uuid,
  title_name text,
  poster_path text,
  media_type text,
  friend_count integer,
  avg_half_stars numeric,
  last_at timestamp with time zone,
  friends jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (
    select app.current_user_id() as id
    where app.current_user_id() is not null
      and app.feature_enabled('atividade-amigos')
  ),
  friends as (
    select f.followee_id as id, s.share_ratings
    from public.follows f
    join me on f.follower_id = me.id
    cross join lateral app.activity_sharing_of(f.followee_id) s
    where f.status = 'accepted'
      and s.share_watched
      and not exists (
        select 1 from public.blocks b
        where (b.blocker_id = me.id and b.blocked_id = f.followee_id)
           or (b.blocker_id = f.followee_id and b.blocked_id = me.id)
      )
    order by f.created_at desc
    limit 500
  ),
  seen as (
    select r.user_id, r.title_id, max(r.watched_at) as at, fr.share_ratings
    from friends fr
    cross join lateral (
      select w.user_id, w.title_id, w.watched_at
      from public.watch_events w
      where w.user_id = fr.id
        and w.source = 'live'
        and w.watched_at >= now() - interval '30 days'
        and w.watched_at <= now()
      order by w.watched_at desc
      limit 50
    ) r
    group by r.user_id, r.title_id, fr.share_ratings
  ),
  per_title as (
    select
      s.title_id,
      count(*)::integer as friend_count,
      max(s.at) as last_at,
      avg(rt.half_stars) filter (where s.share_ratings) as avg_half_stars,
      count(rt.half_stars) filter (where s.share_ratings) as rated_count,
      (array_agg(s.user_id order by s.at desc))[1:3] as friend_ids
    from seen s
    left join public.ratings rt
      on rt.user_id = s.user_id and rt.title_id = s.title_id and rt.episode_id is null
    group by s.title_id
  )
  select
    p.title_id,
    coalesce(tt.title, t.original_title),
    tt.poster_path,
    t.media_type,
    p.friend_count,
    round(p.avg_half_stars, 2),
    p.last_at,
    (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', fp.id, 'handle', fp.handle,
        'displayName', fp.display_name, 'avatarUrl', fp.avatar_url
      ) order by x.ord), '[]'::jsonb)
      from unnest(p.friend_ids) with ordinality as x(id, ord)
      join public.profiles fp on fp.id = x.id
    )
  from per_title p
  join public.titles t on t.id = p.title_id
  left join public.title_translations tt on tt.title_id = t.id and tt.locale = 'pt-BR'
  where p_kind in ('watched', 'trending', 'rated')
    and (p_kind <> 'rated' or (p.rated_count > 0 and p.avg_half_stars >= 8))
  order by
    case when p_kind = 'trending' then p.friend_count end desc nulls last,
    case when p_kind = 'rated' then p.avg_half_stars end desc nulls last,
    p.last_at desc,
    p.title_id
  limit least(greatest(coalesce(p_limit, 20), 1), 30)
$$;

--> statement-breakpoint
revoke all on function app.friend_shelf(text, integer) from public, anon, authenticated;
--> statement-breakpoint
grant execute on function app.friend_shelf(text, integer) to authenticated;
