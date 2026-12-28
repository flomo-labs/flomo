-- Conta banida não grava comparações de nota (#1109), como nas outras tabelas
-- de conteúdo (0091). Só acrescenta um gatilho. Apagar continua liberado.
create trigger rating_comparisons_block_banned
  before insert or update on public.rating_comparisons
  for each row execute function app.block_if_actor_banned();
