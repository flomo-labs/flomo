-- #753: a lista de buscas recentes também devolve a foto de perfil (avatar_url)
-- de quem foi pesquisado, para o menu da busca mostrar a foto como nas
-- sugestões. Só acrescenta a coluna `avatar_url` ao fim do resultado: o código
-- atual lê com `select *` por nome e ignora a coluna nova, então esta migration
-- é compatível com o código em produção. Mudar as colunas de saída exige
-- recriar a função; os privilégios voltam logo abaixo, como na 0037.
drop function app.recent_searches();
--> statement-breakpoint
create function app.recent_searches()
returns table (
  kind text,
  term text,
  media_type text,
  external_id text,
  title text,
  year text,
  poster_path text,
  handle text,
  display_name text,
  avatar_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.kind, r.term, r.media_type, r.external_id, r.title, r.year,
    r.poster_path, p.handle, p.display_name, p.avatar_url
  from public.recent_searches r
  left join public.profiles p on p.id = r.profile_id
  where r.user_id = app.current_user_id()
    and (
      r.kind <> 'person'
      or (
        p.id is not null
        and p.handle not like 'u\_%'
        and not app.blocked_between(r.user_id, p.id)
      )
    )
  order by r.used_at desc, r.id desc
  limit 8
$$;
--> statement-breakpoint
revoke execute on function app.recent_searches() from public;
--> statement-breakpoint
grant execute on function app.recent_searches() to authenticated;
