-- Escrito à mão (#731). Só substitui `app.library_access` (mesma assinatura e
-- mesmos grants; compatível com o código em produção). Decisão do Renato de
-- 2026-12-11: "mostrar notas na biblioteca" passa a seguir o mesmo padrão da
-- biblioteca: ligado a partir dos 18 anos, desligado para menor e para quem
-- não informou a data de nascimento (não é tratado como adulto: ECA Digital).
-- O interruptor gravado continua valendo mais que o padrão. Vale tanto para o
-- dono quanto para quem olha (privacidade recíproca, 0066).
create or replace function app.library_access(p_owner uuid)
returns table (can_view boolean, show_ratings boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with viewer as (
    select app.current_user_id() as id
  ),
  owner_profile as (
    select p.id, p.is_private from public.profiles p where p.id = p_owner
  ),
  viewer_settings as (
    select
      coalesce(a.library_show_ratings,
               coalesce(a.birth_date <= (current_date - interval '18 years')::date, false)) as ratings_,
      coalesce(a.library_open,
               coalesce(a.birth_date <= (current_date - interval '18 years')::date, false)) as open_
    from public.account_privacy a
    where a.user_id = (select v.id from viewer v)
  ),
  settings as (
    select a.library_open, a.library_show_ratings,
      coalesce(a.birth_date <= (current_date - interval '18 years')::date, false) as adult
    from public.account_privacy a
    where a.user_id = p_owner
  ),
  calc as (
    select
      v.id is not null and o.id is not null and (
        v.id = o.id
        or (
          not exists (
            select 1 from public.blocks b
            where (b.blocker_id = v.id and b.blocked_id = o.id)
               or (b.blocker_id = o.id and b.blocked_id = v.id)
          )
          and (
            not o.is_private
            or exists (
              select 1 from public.follows f
              where f.follower_id = v.id
                and f.followee_id = o.id
                and f.status = 'accepted'
            )
          )
          and coalesce((select s.library_open from settings s),
                       (select s.adult from settings s),
                       false)
          and coalesce((select vs.open_ from viewer_settings vs), false)
        )
      ) as can_view,
      v.id is not null and v.id = o.id as is_owner,
      coalesce((select s.library_show_ratings from settings s),
               (select s.adult from settings s),
               false)
        and coalesce((select vs.ratings_ from viewer_settings vs), false)
        as ratings_on
    from viewer v
    left join owner_profile o on true
  )
  select c.can_view, c.can_view and (c.is_owner or c.ratings_on)
  from calc c
$$;
