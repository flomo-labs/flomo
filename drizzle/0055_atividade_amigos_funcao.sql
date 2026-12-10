CREATE INDEX "watch_events_user_live_idx" ON "watch_events" USING btree ("user_id","watched_at" DESC NULLS LAST) WHERE "watch_events"."source" = 'live';--> statement-breakpoint
CREATE INDEX "comment_likes_user_created_idx" ON "comment_likes" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "comments_user_created_idx" ON "comments" USING btree ("user_id","created_at" DESC NULLS LAST);
--> statement-breakpoint
-- Escrito à mão daqui para baixo (#720, ADR-005). Só acrescenta uma função
-- de leitura e índices; compatível com o código em produção.
--
-- app.friend_activity: a atividade de quem a pessoa logada segue, calculada
-- na leitura (sem outbox). Devolve, do mais recente para o mais antigo,
-- eventos dos últimos 30 dias de quem ela segue com vínculo aceito, sem
-- bloqueio entre as duas pessoas, e só o que cada amigo compartilha
-- (`app.activity_sharing_of`, #719):
--   watched: registros marcados na hora (`source = 'live'`; nunca retroativo
--            nem importado). Vários da mesma série pela mesma pessoa na mesma
--            janela de 6 h viram um evento ("assistiu 5 episódios"). A nota
--            vem junto (só em evento de um item), se ele compartilha notas;
--            nota sozinha, sem o registro ao vivo, não é evento.
--   comment: comentário publicado.
--   like:    curtidas em comentários que a pessoa logada pode ler, agrupadas
--            por quem curtiu na mesma janela de 6 h; mostra o comentário da
--            curtida mais recente.
-- Limites de escala: até 500 contas seguidas (as mais recentes) e até 50
-- registros ao vivo, 50 comentários e 50 curtidas por conta no período.
-- Sem usuário logado ou com a funcionalidade `atividade-amigos` desligada
-- para ele, não devolve nada. Cursor: (`cursor_at`, `event_key`) do último
-- evento recebido (`cursor_at` é o texto da data, com microssegundos, para
-- a página seguinte não pular nem repetir evento).
create function app.friend_activity(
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
  comment_author_display_name text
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
  events as (
    select * from watched_events
    union all select * from comment_events
    union all select * from like_events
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
    c.user_id, cp.handle, cp.display_name
  from page e
  join public.profiles ap on ap.id = e.actor_id
  join public.titles t on t.id = e.title_id
  left join public.title_translations tt on tt.title_id = t.id and tt.locale = 'pt-BR'
  left join public.comments c on c.id = e.comment_id
  left join public.profiles cp on cp.id = c.user_id
  order by e.occurred_at desc, e.event_key desc
$$;
--> statement-breakpoint
revoke all on function app.friend_activity(integer, timestamp with time zone, text) from public, anon, authenticated;
--> statement-breakpoint
grant execute on function app.friend_activity(integer, timestamp with time zone, text) to authenticated;
