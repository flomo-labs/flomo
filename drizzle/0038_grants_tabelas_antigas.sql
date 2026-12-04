-- Grants explícitos nas tabelas criadas antes da 0035 (#427).
-- Desde 30/10/2026 o Supabase não concede privilégios a tabelas novas de
-- `public` (supabase db reset, preview branches e projetos novos). Estas
-- tabelas dependiam dos grants padrão: num banco criado do zero o app falharia
-- com `permission denied`. Em produção e no flomo-dev os grants já existem; os
-- comandos abaixo só os reafirmam (GRANT é idempotente e nada é revogado).
-- Por isso o enxugamento vale só para banco novo: bancos antigos mantêm os
-- grants padrão que já tinham (o RLS continua barrando o resto).
-- Escrita à mão: o drizzle-kit não gera GRANT.
--
-- Critério: só o que as policies de RLS e o código usam, só para
-- `authenticated`, nunca `anon`. `flomo_app` (catálogo) já recebe o seu grant
-- explícito na 0019; `follows` já tem `update (status)` por coluna (0021);
-- `follow_attempts` e `follow_limits` ficam fechadas de propósito (0025).

-- Perfil: leitura (policy de select) e edição do próprio (policy de update).
-- Não há insert/delete: o perfil nasce no trigger de auth.users e some em
-- cascata com a conta.
grant select, update on table public.profiles to authenticated;
--> statement-breakpoint

-- Catálogo: o usuário só lê (policies *_select_authenticated). Escrita é do
-- flomo_app. `external_ids` e `provider_payloads` não têm policy para
-- authenticated e continuam sem acesso.
grant select on table
  public.titles, public.title_translations, public.genres,
  public.title_genres, public.seasons, public.episodes
  to authenticated;
--> statement-breakpoint

-- Biblioteca, notas e comentários: policies "all_own" (+ select dos
-- comentários publicados); o código insere, atualiza e apaga.
grant select, insert, update, delete on table
  public.user_titles, public.user_episode_progress, public.watch_events,
  public.ratings, public.comments
  to authenticated;
--> statement-breakpoint

-- Seguidores: o update é só da coluna `status` (0021).
grant select, insert, delete on table public.follows to authenticated;
--> statement-breakpoint

-- Bloqueios: sem update (0024).
grant select, insert, delete on table public.blocks to authenticated;
