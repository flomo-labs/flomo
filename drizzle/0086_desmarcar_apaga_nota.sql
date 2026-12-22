-- Escrito à mão (#142). Desmarcar como assistido apaga a nota do item: nota só
-- existe para o que está assistido, então não entra mais em média nem contagem.
-- Triggers, como nas reações (0053), para valer em qualquer caminho que apague
-- o progresso ou o histórico (desmarcar, apagar registro, desfazer
-- importação). Rodam com o papel de quem apaga, dono das linhas (RLS).
-- Compatível com o código em produção.
create or replace function app.drop_episode_rating()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Desfazer uma importação tira o progresso do lote mesmo quando sobra um
  -- registro de fora dele (item revisto): nesse caso a nota fica.
  if not exists (
    select 1 from public.watch_events w
    where w.user_id = old.user_id and w.episode_id = old.episode_id
  ) then
    delete from public.ratings
    where user_id = old.user_id and episode_id = old.episode_id;
  end if;
  return old;
end;
$$;
--> statement-breakpoint
revoke execute on function app.drop_episode_rating() from public;
--> statement-breakpoint
create trigger user_episode_progress_drop_rating
after delete on public.user_episode_progress
for each row execute function app.drop_episode_rating();
--> statement-breakpoint
-- Filme: a nota só some quando não resta nenhum registro no histórico dele.
create or replace function app.drop_movie_rating()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.episode_id is null and not exists (
    select 1 from public.watch_events w
    where w.user_id = old.user_id
      and w.title_id = old.title_id
      and w.episode_id is null
  ) then
    delete from public.ratings
    where user_id = old.user_id and title_id = old.title_id
      and episode_id is null;
  end if;
  return old;
end;
$$;
--> statement-breakpoint
revoke execute on function app.drop_movie_rating() from public;
--> statement-breakpoint
create trigger watch_events_drop_movie_rating
after delete on public.watch_events
for each row execute function app.drop_movie_rating();
--> statement-breakpoint
-- Notas que ficaram de itens já desmarcados.
delete from public.ratings r
where r.episode_id is not null
  and not exists (
    select 1 from public.user_episode_progress p
    where p.user_id = r.user_id and p.episode_id = r.episode_id
  )
  and not exists (
    select 1 from public.watch_events w
    where w.user_id = r.user_id and w.episode_id = r.episode_id
  );
--> statement-breakpoint
delete from public.ratings r
where r.episode_id is null
  and not exists (
    select 1 from public.watch_events w
    where w.user_id = r.user_id
      and w.title_id = r.title_id
      and w.episode_id is null
  );
--> statement-breakpoint
-- "Apagar meu histórico" (0081): as notas passam a sair antes do progresso e do
-- histórico, senão os triggers acima as apagam primeiro e a contagem devolvida
-- fica errada.
create or replace function app.clear_my_history()
returns table (
  titles integer,
  watched integer,
  ratings integer,
  reactions integer,
  character_votes integer,
  imports integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.current_user_id();
  n_titles integer;
  n_progress integer;
  n_events integer;
  n_ratings integer;
  n_reactions integer;
  n_votes integer;
  n_batches integer;
begin
  if v_user is null then
    raise exception 'clear_my_history exige um usuário autenticado'
      using errcode = '28000';
  end if;

  delete from public.character_votes where user_id = v_user;
  get diagnostics n_votes = row_count;
  delete from public.item_reactions where user_id = v_user;
  get diagnostics n_reactions = row_count;

  delete from public.ratings where user_id = v_user;
  get diagnostics n_ratings = row_count;

  delete from public.user_episode_progress where user_id = v_user;
  get diagnostics n_progress = row_count;
  delete from public.watch_events where user_id = v_user;
  get diagnostics n_events = row_count;

  delete from public.import_changes where user_id = v_user;
  delete from public.import_unmatched where user_id = v_user;
  delete from public.import_metrics where user_id = v_user;

  delete from public.user_titles where user_id = v_user;
  get diagnostics n_titles = row_count;

  delete from public.import_batches where user_id = v_user;
  get diagnostics n_batches = row_count;

  return query select n_titles, n_progress + n_events, n_ratings, n_reactions,
    n_votes, n_batches;
end;
$$;
