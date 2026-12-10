-- #744: bucket público `avatars` do Supabase Storage para as fotos de perfil.
-- ESPECÍFICO DO SUPABASE. Leitura pública (a foto de perfil já aparece, junto
-- com nome e handle, a quem pode ver o perfil, inclusive o privado); o caminho
-- leva um sufixo aleatório a cada troca. Não há policy em storage.objects de
-- propósito: ninguém grava ou apaga pela API do Storage com o JWT do usuário.
-- Só o servidor do Flomo, com a chave secreta, grava e remove, depois de
-- conferir a sessão, e já recompressa a imagem. Os limites abaixo são a rede
-- de segurança do próprio Storage. O guard `if` deixa a migration passar no
-- Postgres puro do CI, que não tem o schema `storage`.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('avatars', 'avatars', true, 262144, array['image/webp'])
    on conflict (id) do update
      set public = true,
          file_size_limit = 262144,
          allowed_mime_types = array['image/webp'];
  end if;
end
$$;
