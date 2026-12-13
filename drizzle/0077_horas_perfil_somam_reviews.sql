-- #861: horas do perfil somam toda visualizacao (inclusive rever). Itens
-- vistos continuam contando uma vez. Mesma assinatura e mesmos grants.
create or replace function app.profile_stats(p_profile_id uuid)
returns table (
  series_count integer,
  movies_count integer,
  episodes_count integer,
  minutes_watched bigint,
  ratings_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with viewer as (
    select app.current_user_id() as id
  ),
  allowed as (
    select p.id
    from public.profiles p, viewer v
    where p.id = p_profile_id
      and v.id is not null
      and not app.blocked_between(v.id, p.id)
      and (
        not p.is_private
        or p.id = v.id
        or exists (
          select 1 from public.follows f
          where f.follower_id = v.id
            and f.followee_id = p.id
            and f.status = 'accepted'
        )
      )
  ),
  episodes_seen as (
    select uep.title_id
    from allowed a
    join public.user_episode_progress uep on uep.user_id = a.id
    join public.user_titles ut
      on ut.user_id = a.id and ut.title_id = uep.title_id and not ut.hidden
  ),
  movies_seen as (
    select distinct we.title_id
    from allowed a
    join public.watch_events we on we.user_id = a.id and we.episode_id is null
    join public.user_titles ut
      on ut.user_id = a.id and ut.title_id = we.title_id and not ut.hidden
    join public.titles t on t.id = we.title_id and t.media_type = 'movie'
  ),
  -- Tempo assistido: soma toda visualizacao (inclusive rever), cada evento com
  -- a duracao do episodio (ou da serie) ou do filme; sem duracao conta zero.
  view_minutes as (
    select coalesce(e.runtime, t.runtime, 0) as minutes
    from allowed a
    join public.watch_events we on we.user_id = a.id and we.episode_id is not null
    join public.user_titles ut
      on ut.user_id = a.id and ut.title_id = we.title_id and not ut.hidden
    join public.episodes e on e.id = we.episode_id
    join public.titles t on t.id = we.title_id
    union all
    select coalesce(t.runtime, 0)
    from allowed a
    join public.watch_events we on we.user_id = a.id and we.episode_id is null
    join public.user_titles ut
      on ut.user_id = a.id and ut.title_id = we.title_id and not ut.hidden
    join public.titles t on t.id = we.title_id and t.media_type = 'movie'
  )
  select
    (select count(distinct title_id) from episodes_seen)::integer,
    (select count(*) from movies_seen)::integer,
    (select count(*) from episodes_seen)::integer,
    (select coalesce(sum(minutes), 0) from view_minutes)::bigint,
    (select count(*)
       from allowed a
       join public.ratings r on r.user_id = a.id
       join public.user_titles ut
         on ut.user_id = a.id and ut.title_id = r.title_id and not ut.hidden)::integer
  from allowed
$$;
