-- "Populares no Flomo" no Descobrir (#1199): os títulos vistos por mais pessoas
-- nos últimos 30 dias, só como contagem agregada. A função não devolve quem viu
-- nem quantas pessoas, e um título só entra com um mínimo de pessoas
-- diferentes. Contam só registros feitos no app, de contas que compartilham o
-- que assistem e que não estão suspensas nem banidas. Só o servidor a chama
-- (flomo_app): a lista é igual para todo mundo e fica em cache.
create function app.popular_titles(p_limit integer default 12)
returns table (
  title_id uuid,
  title_name text,
  poster_path text,
  media_type text
)
language sql
stable
security definer
set search_path = ''
as $$
  with recent as (
    select distinct w.user_id, w.title_id
    from public.watch_events w
    where w.source = 'live'
      and w.watched_at >= now() - interval '30 days'
      and w.watched_at <= now()
  ),
  counted as (
    select u.user_id
    from (select distinct r.user_id from recent r) u
    cross join lateral app.activity_sharing_of(u.user_id) s
    where s.share_watched
      and app.restriction_of(u.user_id) is null
  ),
  per_title as (
    select r.title_id, count(*) as people
    from recent r
    join counted c on c.user_id = r.user_id
    group by r.title_id
    having count(*) >= 3
  )
  select
    t.id,
    coalesce(tt.title, t.original_title),
    tt.poster_path,
    t.media_type
  from per_title p
  join public.titles t on t.id = p.title_id
  join public.title_translations tt
    on tt.title_id = t.id and tt.locale = 'pt-BR' and tt.poster_path is not null
  order by p.people desc, t.id
  limit least(greatest(coalesce(p_limit, 12), 1), 30)
$$;
--> statement-breakpoint
revoke all on function app.popular_titles(integer) from public, anon, authenticated;
--> statement-breakpoint
grant execute on function app.popular_titles(integer) to flomo_app;
--> statement-breakpoint
-- "Quem viu X também viu Y" (#1203): para um título, os que mais aparecem no
-- histórico de quem o viu. Mesmas proteções dos populares (contagem agregada,
-- mínimo de pessoas, só quem compartilha os assistidos e não está suspenso nem
-- banido). Vale todo o histórico, importado também, porque a data não importa.
create function app.also_watched(p_title_id uuid, p_limit integer default 30)
returns table (
  title_id uuid,
  title_name text,
  poster_path text,
  media_type text
)
language sql
stable
security definer
set search_path = ''
as $$
  with viewers as (
    select u.user_id
    from (
      select distinct w.user_id
      from public.watch_events w
      where w.title_id = p_title_id
      limit 500
    ) u
    cross join lateral app.activity_sharing_of(u.user_id) s
    where s.share_watched
      and app.restriction_of(u.user_id) is null
  ),
  per_title as (
    select w.title_id, count(distinct w.user_id) as people
    from viewers v
    join public.watch_events w on w.user_id = v.user_id
    where w.title_id <> p_title_id
    group by w.title_id
    having count(distinct w.user_id) >= 3
  )
  select
    t.id,
    coalesce(tt.title, t.original_title),
    tt.poster_path,
    t.media_type
  from per_title p
  join public.titles t on t.id = p.title_id
  join public.title_translations tt
    on tt.title_id = t.id and tt.locale = 'pt-BR' and tt.poster_path is not null
  order by p.people desc, t.id
  limit least(greatest(coalesce(p_limit, 30), 1), 30)
$$;
--> statement-breakpoint
revoke all on function app.also_watched(uuid, integer) from public, anon, authenticated;
--> statement-breakpoint
grant execute on function app.also_watched(uuid, integer) to flomo_app;
--> statement-breakpoint
-- Chave do acesso antecipado (#449) das listas do Explorar no Descobrir: nasce
-- desligada e é liberada em /admin.
insert into public.early_access_features (key, name, description, state)
values (
  'explorar',
  'Explorar no Descobrir',
  'Listas "Porque você assistiu", "Quem viu também viu" e "Populares no Flomo" no Descobrir.',
  'off'
)
on conflict (key) do nothing;
--> statement-breakpoint
-- O servidor (flomo_app, sem usuário) pergunta se a chave está liberada para
-- todos, para mostrar os populares também a visitantes.
grant execute on function app.feature_enabled(text) to flomo_app;
