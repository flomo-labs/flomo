-- Conta banida não age (#815, parte da moderação #89). A sessão continua
-- válida de propósito: é por ela que a pessoa vê o aviso, contesta, exporta os
-- dados e exclui a conta. Em vez de encerrar a sessão, o banco recusa (SQLSTATE
-- SN001) criar e alterar conteúdo quando quem age está banido, e vale por
-- qualquer caminho (app ou API do Supabase). Os gatilhos olham quem age, não o
-- dono da linha: a moderação segue agindo sobre o conteúdo de quem está
-- banido, e rotinas sem login não mudam. Excluir continua liberado (título da
-- biblioteca, histórico, comentários, conta). Desmarcar um episódio e desfazer
-- uma importação recalculam o andamento, que é alteração, e são recusados.
-- `app.has_permission`, `app.is_admin` e `app.is_moderator` passam a negar tudo
-- a quem está banido. Compatível com o código em produção: só quem recebe um
-- banimento passa a ser recusado.
create function app.block_if_actor_banned()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if app.restriction_of(app.current_user_id()) = 'banned' then
    raise exception 'account banned' using errcode = 'SN001';
  end if;
  return new;
end;
$$;
--> statement-breakpoint
revoke execute on function app.block_if_actor_banned() from public, anon, authenticated;
--> statement-breakpoint
create trigger user_titles_block_banned
  before insert or update on public.user_titles
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
create trigger user_episode_progress_block_banned
  before insert or update on public.user_episode_progress
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
create trigger watch_events_block_banned
  before insert or update on public.watch_events
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
create trigger ratings_block_banned
  before insert or update on public.ratings
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
create trigger item_reactions_block_banned
  before insert or update on public.item_reactions
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
create trigger character_votes_block_banned
  before insert or update on public.character_votes
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
create trigger comment_likes_block_banned
  before insert on public.comment_likes
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
-- Marca de spoiler do próprio comentário (o texto já é travado desde a 0073).
create trigger comments_block_banned
  before update on public.comments
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
-- Só o aceite direto de um pedido: o aceite automático de quando o perfil vira
-- público acontece dentro de outro gatilho e não pode impedir a troca.
create trigger follows_block_banned_accept
  before update on public.follows
  for each row when (pg_trigger_depth() = 0)
  execute function app.block_if_actor_banned();
--> statement-breakpoint
-- O nome de usuário fica de fora do gatilho de perfil da 0073.
create trigger profiles_block_banned_handle
  before update on public.profiles
  for each row when (old.handle is distinct from new.handle)
  execute function app.block_if_actor_banned();
--> statement-breakpoint
create trigger import_batches_block_banned
  before insert or update on public.import_batches
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
-- Só o insert: o contador de votos atualiza a ideia quando alguém tira o voto.
create trigger feature_ideas_block_banned
  before insert on public.feature_ideas
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
create trigger feature_idea_votes_block_banned
  before insert on public.feature_idea_votes
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
create trigger early_access_requests_block_banned
  before insert on public.early_access_requests
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
create trigger early_access_redemptions_block_banned
  before insert on public.early_access_redemptions
  for each row execute function app.block_if_actor_banned();
--> statement-breakpoint
-- app.has_permission (0070): banido não modera, mesmo sem perder o papel.
create or replace function app.has_permission(p_key text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return app.restriction_of(app.current_user_id()) is distinct from 'banned'
    and exists (
      select 1 from public.user_roles r
      where r.user_id = app.current_user_id()
        and (
          r.role = 'admin'
          or (
            r.role = 'moderator'
            and exists (
              select 1 from public.moderator_permissions m
              where m.user_id = r.user_id and m.permission = p_key
            )
          )
        )
    );
end;
$$;
--> statement-breakpoint
-- app.is_admin (0042) e app.is_moderator (0070): o mesmo para quem só confere o
-- papel (gestão de papéis, acesso antecipado e filas).
create or replace function app.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.restriction_of(app.current_user_id()) is distinct from 'banned'
    and exists (
      select 1 from public.user_roles r
      where r.user_id = app.current_user_id() and r.role = 'admin'
    )
$$;
--> statement-breakpoint
create or replace function app.is_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.restriction_of(app.current_user_id()) is distinct from 'banned'
    and exists (
      select 1 from public.user_roles r
      where r.user_id = app.current_user_id() and r.role in ('admin', 'moderator')
    )
$$;
