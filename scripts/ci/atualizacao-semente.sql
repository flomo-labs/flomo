-- Dados sintéticos do teste de atualização das migrations (#457), inseridos num
-- banco descartável no esquema da ÚLTIMA VERSÃO LANÇADA. NUNCA rodar num banco
-- de verdade.
--
-- Ao mexer aqui: só entram tabelas e colunas que já existem na última tag
-- (scripts/ci/atualizacao-migrations.mjs lista as tabelas que ficaram sem
-- dado). Se uma versão nova mudar uma coluna usada aqui, o primeiro PR com
-- migration depois dela falha neste arquivo e ajusta a linha.

-- Quatro contas. O gatilho de auth.users cria o perfil de cada uma.
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'ana@example.com', '{"name":"Ana Teste"}', now()),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'bia@example.com', '{"name":"Bia Teste"}', now()),
  ('cccccccc-0000-4000-8000-00000000000c', 'caio@example.com', '{"name":"Caio Teste"}', now()),
  ('dddddddd-0000-4000-8000-00000000000d', 'duda@example.com', '{}', now());
update public.profiles set handle = 'ana.teste', bio = 'Conta sintética'
  where id = 'aaaaaaaa-0000-4000-8000-00000000000a';
update public.profiles set handle = 'bia.teste', is_private = true
  where id = 'bbbbbbbb-0000-4000-8000-00000000000b';
update public.profiles set handle = 'caio.teste'
  where id = 'cccccccc-0000-4000-8000-00000000000c';

insert into public.comment_limits (window_seconds, max_count) values (60, 100);
insert into public.follow_limits (window_seconds, max_count) values (60, 100);
insert into public.report_limits (window_seconds, max_count) values (60, 100);
insert into public.early_access_limits (window_seconds, max_count) values (60, 100);
insert into public.idea_limits (kind, window_seconds, max_count) values ('vote', 60, 100);

-- Catálogo: um filme e uma série com uma temporada e dois episódios.
insert into public.titles (id, media_type, original_title, release_date, runtime, status) values
  ('10000000-0000-4000-8000-000000000001', 'movie', 'Filme Sintético', '2020-01-02', 100, 'released'),
  ('10000000-0000-4000-8000-000000000002', 'tv', 'Série Sintética', '2021-03-04', 45, 'returning');
insert into public.title_translations (title_id, locale, title) values
  ('10000000-0000-4000-8000-000000000001', 'pt-BR', 'Filme Sintético'),
  ('10000000-0000-4000-8000-000000000002', 'pt-BR', 'Série Sintética');
insert into public.genres (id, name) values ('11000000-0000-4000-8000-000000000001', 'Drama');
insert into public.title_genres (title_id, genre_id) values
  ('10000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000001');
insert into public.seasons (id, title_id, season_number) values
  ('12000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 1);
insert into public.episodes (id, season_id, episode_number, name, air_date, runtime) values
  ('13000000-0000-4000-8000-000000000001', '12000000-0000-4000-8000-000000000001', 1, 'Um', '2021-03-04', 45),
  ('13000000-0000-4000-8000-000000000002', '12000000-0000-4000-8000-000000000001', 2, 'Dois', '2021-03-11', 45);
insert into public.external_ids (provider, entity_type, external_id, entity_id) values
  ('tmdb', 'movie', '1', '10000000-0000-4000-8000-000000000001'),
  ('tmdb', 'tv', '2', '10000000-0000-4000-8000-000000000002');
insert into public.provider_payloads (provider, resource, payload, fetched_at, expires_at) values
  ('tmdb', 'movie/1', '{}', now(), now() + interval '1 day');

-- Biblioteca, histórico, notas e reações.
insert into public.import_batches (id, user_id, source, file_format) values
  ('20000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'csv', 'sintetico');
insert into public.user_titles (user_id, title_id, status, import_batch_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', 'watched', '20000000-0000-4000-8000-000000000001'),
  ('aaaaaaaa-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000002', 'watching', null),
  ('bbbbbbbb-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000001', 'watchlist', null);
insert into public.user_episode_progress (user_id, episode_id, title_id, watched_at) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '13000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', now());
insert into public.watch_events (user_id, title_id, episode_id, watched_at, watched_at_precision, source, rating_half_stars) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', null, now(), 'exact', 'live', 8),
  ('aaaaaaaa-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000002', '13000000-0000-4000-8000-000000000001', null, 'unknown', 'import_csv', null);
insert into public.ratings (user_id, title_id, episode_id, half_stars) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', null, 8),
  ('aaaaaaaa-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000002', '13000000-0000-4000-8000-000000000001', 9);
insert into public.item_reactions (user_id, title_id, reaction) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', 'gostei');
insert into public.character_votes (user_id, title_id, person_id, person_name) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', '1', 'Pessoa Sintética');
insert into public.import_changes (user_id, batch_id, field, title_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-000000000001', 'status', '10000000-0000-4000-8000-000000000001');
insert into public.import_unmatched (user_id, batch_id, kind, raw_title, reason) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-000000000001', 'movie', 'Sem par', 'no_match');
insert into public.import_metrics (user_id, action, items, cpu_ms, wall_ms) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'apply', 1, 1, 1);

-- Rede social: seguir, bloquear, comentar e curtir.
insert into public.follows (follower_id, followee_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'bbbbbbbb-0000-4000-8000-00000000000b'),
  ('cccccccc-0000-4000-8000-00000000000c', 'aaaaaaaa-0000-4000-8000-00000000000a');
insert into public.blocks (blocker_id, blocked_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'dddddddd-0000-4000-8000-00000000000d');
insert into public.comments (id, user_id, title_id, episode_id, body) values
  ('30000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000001', null, 'Comentário sintético'),
  ('30000000-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-00000000000c', '10000000-0000-4000-8000-000000000002', '13000000-0000-4000-8000-000000000001', 'Outro comentário');
insert into public.comment_likes (comment_id, user_id) values
  ('30000000-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-00000000000c');
insert into public.comment_attempts (user_id) values ('aaaaaaaa-0000-4000-8000-00000000000a');
insert into public.follow_attempts (follower_id) values ('aaaaaaaa-0000-4000-8000-00000000000a');
insert into public.report_attempts (user_id) values ('aaaaaaaa-0000-4000-8000-00000000000a');
insert into public.recent_searches (user_id, kind, term) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'query', 'sintético');

-- Preferências e registros da conta.
insert into public.account_privacy (user_id, birth_date) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '1990-01-01')
  on conflict (user_id) do update set birth_date = excluded.birth_date;
insert into public.app_version_seen (user_id, version) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '0.1.0');
insert into public.discover_preferences (user_id, order_ids) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', '{a,b}');
insert into public.email_preferences (user_id, announcements) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', false);
insert into public.email_notice_sends (notice_id, user_id) values
  ('aviso-sintetico', 'aaaaaaaa-0000-4000-8000-00000000000a');
insert into public.notification_preferences (user_id, type, channel, enabled) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'follow_request', 'email', false);
insert into public.notification_email_sends (user_id, type, source_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'follow_request', 'cccccccc-0000-4000-8000-00000000000c');
insert into public.notifications (user_id, type, actor_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'follow', 'cccccccc-0000-4000-8000-00000000000c');

-- Moderação: papéis, denúncia, ação, sanção e contestação.
insert into public.user_roles (user_id, role) values
  ('cccccccc-0000-4000-8000-00000000000c', 'moderator');
insert into public.moderator_permissions (user_id, permission) values
  ('cccccccc-0000-4000-8000-00000000000c', 'hide_comment');
insert into public.reports (id, reporter_id, target_type, target_id, target_user_id, reason) values
  ('40000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'comment', '30000000-0000-4000-8000-000000000002', 'cccccccc-0000-4000-8000-00000000000c', 'spam');
insert into public.moderation_actions (id, report_id, actor_id, actor_role, permission, action, target_type, target_id, target_user_id, reason) values
  ('41000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-00000000000c', 'moderator', 'hide_comment', 'warn', 'profile', 'bbbbbbbb-0000-4000-8000-00000000000b', 'bbbbbbbb-0000-4000-8000-00000000000b', 'Motivo sintético');
insert into public.account_sanctions (action_id, user_id, kind) values
  ('41000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', 'warn');
insert into public.moderation_contests (action_id, user_id, message) values
  ('41000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', 'Contestação sintética');
insert into public.moderation_notice_views (user_id) values ('bbbbbbbb-0000-4000-8000-00000000000b');
insert into public.profile_content_removals (action_id, user_id, field, previous_value) values
  ('41000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', 'bio', 'antes');

-- Acesso antecipado. As tabelas de auditoria se enchem pelos gatilhos.
insert into public.early_access_features (key, name) values ('recurso-sintetico', 'Recurso sintético');
insert into public.early_access_members (user_id, source) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'manual');
insert into public.early_access_requests (user_id) values ('cccccccc-0000-4000-8000-00000000000c');
insert into public.early_access_codes (id, code_hash, max_uses) values
  ('50000000-0000-4000-8000-000000000001', repeat('a', 64), 5);
insert into public.early_access_redemptions (code_id, user_id) values
  ('50000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a');
insert into public.early_access_attempts (user_id) values ('aaaaaaaa-0000-4000-8000-00000000000a');

-- Ideias de funcionalidade.
insert into public.feature_ideas (id, author_id, title, title_key, status) values
  ('60000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Ideia sintética', 'ideia sintetica', 'open');
insert into public.feature_idea_votes (idea_id, user_id) values
  ('60000000-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-00000000000c');
insert into public.idea_attempts (user_id, kind) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'vote');
insert into public.idea_positions (idea_id, position) values
  ('60000000-0000-4000-8000-000000000001', 1)
  on conflict do nothing;
