-- Escrito à mão (#729, ADR-005). Só acrescenta duas funções de leitura;
-- compatível com o código em produção. Mesmas regras da `app.friend_activity`
-- (0055): só quem a pessoa logada segue com vínculo aceito, sem bloqueio entre
-- as duas, só o que cada amigo compartilha (`app.activity_sharing_of`), só
-- registros ao vivo, sem usuário logado ou com a chave `atividade-amigos`
-- desligada para ele não devolve nada. Limites: até 500 contas seguidas (as
-- mais recentes) e até 50 registros ao vivo por conta nos últimos 30 dias.

-- app.friend_shelf: prateleiras do Descobrir.
--   'watched':  assistidos pelos amigos (mais recente primeiro);
--   'trending': em alta entre os amigos (mais amigos primeiro, 30 dias);
--   'rated':    bem avaliados (média das notas dos amigos >= 4 estrelas; só
--               conta nota de título que o amigo marcou ao vivo no período,
--               porque a tabela de notas não distingue importação).
-- Devolve no máximo p_limit (1 a 30, padrão 20) títulos.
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
  last_at timestamp with time zone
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
      count(rt.half_stars) filter (where s.share_ratings) as rated_count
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
    p.last_at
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
--> statement-breakpoint

-- app.title_friends: amigos que assistiram um título (marcado ao vivo, sem
-- limite de janela), com a nota do título se compartilha notas. `total` é
-- quantos amigos assistiram (não só os devolvidos). Devolve no máximo
-- p_limit (1 a 50, padrão 20), do que assistiu mais recentemente.
create function app.title_friends(
  p_title_id uuid,
  p_limit integer default 20
)
returns table (
  total integer,
  actor_id uuid,
  actor_handle text,
  actor_display_name text,
  actor_avatar_url text,
  watched_at timestamp with time zone,
  half_stars smallint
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
    select fr.id, fr.share_ratings, w.at
    from friends fr
    cross join lateral (
      select max(w.watched_at) as at
      from public.watch_events w
      where w.user_id = fr.id
        and w.title_id = p_title_id
        and w.source = 'live'
        and w.watched_at <= now()
    ) w
    where w.at is not null
  )
  select
    (count(*) over ())::integer,
    s.id, p.handle, p.display_name, p.avatar_url,
    s.at,
    case when s.share_ratings then (
      select r.half_stars from public.ratings r
      where r.user_id = s.id and r.title_id = p_title_id and r.episode_id is null
    ) end
  from seen s
  join public.profiles p on p.id = s.id
  order by s.at desc, s.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;
--> statement-breakpoint
revoke all on function app.title_friends(uuid, integer) from public, anon, authenticated;
--> statement-breakpoint
grant execute on function app.title_friends(uuid, integer) to authenticated;
