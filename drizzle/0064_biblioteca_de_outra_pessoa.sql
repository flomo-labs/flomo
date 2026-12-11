-- Escrito à mão (#119, épica #758). Só acrescenta uma função de leitura;
-- compatível com o código em produção.
--
-- app.library_of: a biblioteca de `p_owner` vista pela pessoa logada. A
-- decisão de quem pode ver é de `app.library_access` (0063): sem permissão,
-- não devolve linha nenhuma (fechada por escolha, idade, perfil privado ou
-- bloqueio dá o mesmo resultado). Nunca devolve título oculto, nem para o
-- dono (a lista de ocultos é só dele, pela tela da própria biblioteca).
-- Devolve só título e situação; a nota só vem se `app.library_access` diz
-- que as notas aparecem (só filmes têm nota do título; série tem nota por
-- episódio, que não sai daqui). Sem progresso, datas nem episódios vistos.
--
-- Filtros: `p_media_type` ('tv' ou 'movie') e `p_status` (uma situação).
-- Ordem da Biblioteca: marcado como visto mais recentemente primeiro, depois
-- a situação mudada mais recentemente. Paginada por cursor (sem OFFSET): o
-- cursor é o trio (`cursor_sort`, `cursor_updated`, `title_id`) da última
-- linha recebida, com as datas em texto para não perder microssegundos.
-- Páginas de até 100 (o padrão é 60).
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
    i.sort_at::text, i.updated_at::text
  from items i
  where p_cursor_title is null
    or (i.sort_at, i.updated_at, i.title_id)
       < (p_cursor_sort, p_cursor_updated, p_cursor_title)
  order by i.sort_at desc, i.updated_at desc, i.title_id desc
  limit least(greatest(coalesce(p_limit, 60), 1), 100)
$$;
--> statement-breakpoint
revoke all on function app.library_of(uuid, text, text, text, integer, timestamp with time zone, timestamp with time zone, uuid) from public, anon;
--> statement-breakpoint
grant execute on function app.library_of(uuid, text, text, text, integer, timestamp with time zone, timestamp with time zone, uuid) to authenticated;
