-- Silenciar uma pessoa (#800). Só acrescenta: tabela nova, uma função de
-- leitura nova e três funções de atividade dos amigos recriadas com a mesma
-- assinatura (friend_activity, friend_shelf, title_friends), agora sem a
-- pessoa silenciada. Sem nenhuma linha em `mutes`, nada do que roda hoje muda.
--
-- As partes abaixo do último CREATE POLICY foram escritas à mão.
CREATE TABLE "mutes" (
	"muter_id" uuid NOT NULL,
	"muted_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mutes_muter_id_muted_id_pk" PRIMARY KEY("muter_id","muted_id"),
	CONSTRAINT "mutes_not_self" CHECK ("mutes"."muter_id" <> "mutes"."muted_id")
);
--> statement-breakpoint
ALTER TABLE "mutes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "mutes" ADD CONSTRAINT "mutes_muter_id_profiles_id_fk" FOREIGN KEY ("muter_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mutes" ADD CONSTRAINT "mutes_muted_id_profiles_id_fk" FOREIGN KEY ("muted_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mutes_muted_idx" ON "mutes" USING btree ("muted_id");--> statement-breakpoint
CREATE POLICY "mutes_select_own" ON "mutes" AS PERMISSIVE FOR SELECT TO "authenticated" USING ("mutes"."muter_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "mutes_insert_as_muter" ON "mutes" AS PERMISSIVE FOR INSERT TO "authenticated" WITH CHECK ("mutes"."muter_id" = (select app.current_user_id()));--> statement-breakpoint
CREATE POLICY "mutes_delete_as_muter" ON "mutes" AS PERMISSIVE FOR DELETE TO "authenticated" USING ("mutes"."muter_id" = (select app.current_user_id()));
--> statement-breakpoint
-- Supabase não concede privilégios em tabela nova. Sem UPDATE: só se cria ou
-- se desfaz.
revoke all on table public.mutes from anon, authenticated;
--> statement-breakpoint
grant select, insert, delete on table public.mutes to authenticated;
--> statement-breakpoint
-- app.muted_profiles: quem o usuário atual silenciou, do mais recente para o
-- mais antigo. Devolve só nome de exibição, handle e foto, também de perfil
-- privado (para poder desfazer). Quem bloqueou o usuário fica de fora: para o
-- bloqueado, o perfil de quem bloqueou não existe.
create function app.muted_profiles()
returns table (
  profile_id uuid,
  handle text,
  display_name text,
  avatar_url text,
  muted_at timestamp with time zone
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.handle, p.display_name, p.avatar_url, m.created_at
  from public.mutes m
  join public.profiles p on p.id = m.muted_id
  where m.muter_id = app.current_user_id()
    and not exists (
      select 1 from public.blocks b
      where b.blocker_id = m.muted_id and b.blocked_id = m.muter_id
    )
  order by m.created_at desc, m.muted_id
$$;
--> statement-breakpoint
revoke all on function app.muted_profiles() from public, anon, authenticated;
--> statement-breakpoint
grant execute on function app.muted_profiles() to authenticated;
--> statement-breakpoint
create or replace function app.friend_activity(
  p_limit integer default 30,
  p_before_at timestamp with time zone default null,
  p_before_key text default null
)
returns table (
  kind text,
  event_key text,
  occurred_at timestamp with time zone,
  cursor_at text,
  actor_id uuid,
  actor_handle text,
  actor_display_name text,
  actor_avatar_url text,
  title_id uuid,
  title_name text,
  poster_path text,
  media_type text,
  season_from integer,
  episode_from integer,
  season_to integer,
  episode_to integer,
  item_count integer,
  half_stars smallint,
  comment_id uuid,
  comment_body text,
  contains_spoilers boolean,
  comment_author_id uuid,
  comment_author_handle text,
  comment_author_display_name text,
  character_name text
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
    select f.followee_id as id, s.share_watched, s.share_ratings, s.share_likes, s.share_comments
    from public.follows f
    join me on f.follower_id = me.id
    cross join lateral app.activity_sharing_of(f.followee_id) s
    where f.status = 'accepted'
      and not exists (
        select 1 from public.blocks b
        where (b.blocker_id = me.id and b.blocked_id = f.followee_id)
           or (b.blocker_id = f.followee_id and b.blocked_id = me.id)
      )
      and not exists (
        select 1 from public.mutes m
        where m.muter_id = me.id and m.muted_id = f.followee_id
      )
    order by f.created_at desc
    limit 500
  ),
  watched_raw as (
    select r.*
    from friends fr
    cross join lateral (
      select w.user_id, w.title_id, w.episode_id, w.watched_at,
             floor(extract(epoch from w.watched_at) / 21600)::bigint as bucket
      from public.watch_events w
      where w.user_id = fr.id
        and fr.share_watched
        and w.source = 'live'
        and w.watched_at >= now() - interval '30 days'
        and w.watched_at <= now()
      order by w.watched_at desc
      limit 50
    ) r
  ),
  watched_grouped as (
    select
      w.user_id, w.title_id, w.bucket,
      max(w.watched_at) as at,
      count(*)::integer as n,
      (array_agg(w.episode_id order by w.watched_at desc))[1] as last_episode_id,
      min(se.season_number * 100000 + ep.episode_number) as first_pos,
      max(se.season_number * 100000 + ep.episode_number) as last_pos
    from watched_raw w
    left join public.episodes ep on ep.id = w.episode_id
    left join public.seasons se on se.id = ep.season_id
    group by w.user_id, w.title_id, w.bucket
  ),
  watched_events as (
    select
      'watched'::text as kind,
      'w:' || g.user_id || ':' || g.title_id || ':' || g.bucket as event_key,
      g.at as occurred_at,
      g.user_id as actor_id,
      g.title_id,
      (g.first_pos / 100000)::integer as season_from,
      (g.first_pos % 100000)::integer as episode_from,
      (g.last_pos / 100000)::integer as season_to,
      (g.last_pos % 100000)::integer as episode_to,
      g.n as item_count,
      case when g.n = 1 and fr.share_ratings then (
        select r.half_stars from public.ratings r
        where r.user_id = g.user_id
          and r.title_id = g.title_id
          and r.episode_id is not distinct from g.last_episode_id
      ) end as half_stars,
      null::uuid as comment_id
    from watched_grouped g
    join friends fr on fr.id = g.user_id
  ),
  comment_events as (
    select
      'comment'::text, 'c:' || c.id, c.created_at, c.user_id, c.title_id,
      se.season_number, ep.episode_number, se.season_number, ep.episode_number,
      1, null::smallint, c.id
    from friends fr
    cross join lateral (
      select c.* from public.comments c
      where c.user_id = fr.id
        and fr.share_comments
        and c.moderation_status = 'published'
        and c.created_at >= now() - interval '30 days'
      order by c.created_at desc
      limit 50
    ) c
    left join public.episodes ep on ep.id = c.episode_id
    left join public.seasons se on se.id = coalesce(c.season_id, ep.season_id)
  ),
  like_raw as (
    select l.user_id, l.comment_id, l.created_at,
           floor(extract(epoch from l.created_at) / 21600)::bigint as bucket
    from friends fr
    cross join lateral (
      select l.* from public.comment_likes l
      where l.user_id = fr.id
        and fr.share_likes
        and l.created_at >= now() - interval '30 days'
      order by l.created_at desc
      limit 50
    ) l
    join public.comments c on c.id = l.comment_id
    cross join me
    where c.moderation_status = 'published'
      and not exists (
        select 1 from app.comment_hidden_author_ids() h(id) where h.id = c.user_id
      )
      and not exists (
        select 1 from public.blocks b
        where b.blocker_id = me.id and b.blocked_id = c.user_id
      )
      and not exists (
        select 1 from public.mutes m
        where m.muter_id = me.id and m.muted_id = c.user_id
      )
  ),
  like_events as (
    select
      'like'::text, 'l:' || g.user_id || ':' || g.bucket, g.at, g.user_id, c.title_id,
      null::integer, null::integer, null::integer, null::integer,
      g.n, null::smallint, c.id
    from (
      select r.user_id, r.bucket,
             max(r.created_at) as at,
             count(*)::integer as n,
             (array_agg(r.comment_id order by r.created_at desc))[1] as last_comment_id
      from like_raw r
      group by r.user_id, r.bucket
    ) g
    join public.comments c on c.id = g.last_comment_id
  ),
  vote_events as (
    select
      'vote'::text, 'v:' || v.id, v.created_at, v.user_id, v.title_id,
      se.season_number, ep.episode_number, se.season_number, ep.episode_number,
      1,
      case when fr.share_ratings then (
        select r.half_stars from public.ratings r
        where r.user_id = v.user_id
          and r.title_id = v.title_id
          and r.episode_id is not distinct from v.episode_id
      ) end,
      null::uuid
    from friends fr
    cross join lateral (
      select cv.* from public.character_votes cv
      where cv.user_id = fr.id
        and fr.share_watched
        and cv.created_at >= now() - interval '30 days'
      order by cv.created_at desc
      limit 50
    ) v
    left join public.episodes ep on ep.id = v.episode_id
    left join public.seasons se on se.id = ep.season_id
    -- O voto que cai na mesma janela de 6 h de um "assistiu" do mesmo título
    -- vai junto dele (o personagem sai no "assistiu"), sem linha repetida.
    where not exists (
      select 1 from watched_grouped g
      where g.user_id = v.user_id
        and g.title_id = v.title_id
        and g.bucket = floor(extract(epoch from v.created_at) / 21600)::bigint
    )
  ),
  events as (
    select * from watched_events
    union all select * from comment_events
    union all select * from like_events
    union all select * from vote_events
  ),
  page as (
    select e.*
    from events e
    where p_before_at is null
       or (e.occurred_at, e.event_key) < (p_before_at, p_before_key)
    order by e.occurred_at desc, e.event_key desc
    limit least(greatest(coalesce(p_limit, 30), 1), 50)
  )
  select
    e.kind, e.event_key, e.occurred_at, e.occurred_at::text,
    e.actor_id, ap.handle, ap.display_name, ap.avatar_url,
    e.title_id,
    coalesce(tt.title, t.original_title),
    tt.poster_path,
    t.media_type,
    e.season_from, e.episode_from, e.season_to, e.episode_to,
    e.item_count, e.half_stars,
    e.comment_id,
    c.body, c.contains_spoilers,
    c.user_id, cp.handle, cp.display_name,
    vc.name
  from page e
  join public.profiles ap on ap.id = e.actor_id
  join public.titles t on t.id = e.title_id
  left join public.title_translations tt on tt.title_id = t.id and tt.locale = 'pt-BR'
  left join public.comments c on c.id = e.comment_id
  left join public.profiles cp on cp.id = c.user_id
  left join lateral (
    select case
        when cv.character is null or cv.character ~* '^\s*self\s*([-–(]|$)' then cv.person_name
        else cv.character
      end as name
    from public.character_votes cv
    where (
        e.kind = 'vote'
        and cv.id = case when e.kind = 'vote' then substr(e.event_key, 3)::uuid end
      )
      or (
        e.kind = 'watched'
        and cv.user_id = e.actor_id
        and cv.title_id = e.title_id
        and floor(extract(epoch from cv.created_at) / 21600)::bigint
          = case when e.kind = 'watched' then split_part(e.event_key, ':', 4)::bigint end
      )
    order by cv.created_at desc
    limit 1
  ) vc on true
  order by e.occurred_at desc, e.event_key desc
$$;
--> statement-breakpoint
create or replace function app.friend_shelf(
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
      and not exists (
        select 1 from public.mutes m
        where m.muter_id = me.id and m.muted_id = f.followee_id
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
create or replace function app.title_friends(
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
      and not exists (
        select 1 from public.mutes m
        where m.muter_id = me.id and m.muted_id = f.followee_id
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
