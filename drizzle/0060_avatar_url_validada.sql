-- #340: a URL de avatar só vale se for https e de origem conhecida.
-- Origens: fotos do Google (cadastro) e o bucket público `avatars` do Supabase
-- Storage (fotos enviadas, #744). Fora disso o endereço é recusado, porque a
-- foto passa a ser exibida e carregada no navegador de outras pessoas.
create or replace function app.avatar_url_allowed(url text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select url is null or (
    char_length(url) <= 500
    and (
      url ~ '^https://lh[0-9]+\.googleusercontent\.com/[A-Za-z0-9_./=-]+$'
      or url ~ '^https://[a-z0-9]{20}\.supabase\.co/storage/v1/object/public/avatars/[A-Za-z0-9_./-]+$'
    )
  )
$$;
--> statement-breakpoint
grant execute on function app.avatar_url_allowed(text) to authenticated, service_role;
--> statement-breakpoint
-- Endereços que já estavam no perfil e não passam na regra viram "sem foto"
-- (aparecem as iniciais); sem isso a constraint não poderia ser validada.
update public.profiles
set avatar_url = null
where not app.avatar_url_allowed(avatar_url);
--> statement-breakpoint
alter table public.profiles
  add constraint profiles_avatar_url_allowed
  check (app.avatar_url_allowed(avatar_url));
--> statement-breakpoint
-- O gatilho do cadastro nunca pode falhar por causa da foto: metadados com
-- endereço fora da regra entram como "sem foto". Os metadados do cadastro por
-- e-mail são escritos pelo próprio cliente, então só a origem do Google é
-- aceita ali; o bucket `avatars` só recebe endereço gravado pelo servidor
-- (qualquer projeto *.supabase.co passaria no padrão, inclusive o de quem
-- quisesse hospedar a imagem e rastrear quem a vê). O corte do nome em 50
-- caracteres (0016) continua.
create or replace function app.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  photo text := coalesce(
    new.raw_user_meta_data ->> 'avatar_url',
    new.raw_user_meta_data ->> 'picture'
  );
begin
  insert into public.profiles (id, handle, display_name, avatar_url)
  values (
    new.id,
    'u_' || left(replace(new.id::text, '-', ''), 12),
    nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')), 50), ''),
    case
      when photo ~ '^https://lh[0-9]+\.googleusercontent\.com/'
        and app.avatar_url_allowed(photo) then photo
      else null
    end
  );
  return new;
end;
$$;
