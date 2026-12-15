-- Escrito à mão (#877). "Apagar meu histórico": limpa o que a pessoa registrou
-- (biblioteca, histórico de assistido, notas, reações, personagens favoritos e
-- importações) e mantém o resto da conta (seguidores, preferências, perfil,
-- curtidas e comentários, bloqueios, moderação, notificações, pesquisas
-- recentes). Só acrescenta uma função; compatível com o código em produção.
--
-- security definer, mas só age sobre `app.current_user_id()`: nunca recebe o
-- id de quem apagar. Ordem (importa por causa dos gatilhos e das chaves):
--  1. reações e votos (os gatilhos de `user_episode_progress` e `watch_events`
--     os apagariam de qualquer jeito; sair antes deixa a contagem exata);
--  2. progresso e histórico de assistido;
--  3. notas;
--  4. registros das importações (mudanças, pendentes, métricas);
--  5. `user_titles`, só depois de tudo que aponta para o título;
--  6. os lotes por último: com as linhas que guardam `import_batch_id` já
--     fora, a chave (`on delete set null`) não precisa reescrever nada.
-- Devolve quantas linhas saíram de cada grupo. Não tem desfazer.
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

  delete from public.user_episode_progress where user_id = v_user;
  get diagnostics n_progress = row_count;
  delete from public.watch_events where user_id = v_user;
  get diagnostics n_events = row_count;

  delete from public.ratings where user_id = v_user;
  get diagnostics n_ratings = row_count;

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
--> statement-breakpoint
revoke all on function app.clear_my_history() from public, anon;
--> statement-breakpoint
grant execute on function app.clear_my_history() to authenticated;
