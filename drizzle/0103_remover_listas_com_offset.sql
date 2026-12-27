-- Remoção das listas de seguidores e de seguindo paginadas por `offset` (#371).
--
-- Desde a paginação por cursor (#361, migration 0028) o código chama só as
-- versões com 4 argumentos. As antigas, com `p_offset` (0023, 0027), ficaram
-- para o deploy não quebrar e já não têm quem as use.
--
-- A assinatura vai completa para o `drop` não alcançar as versões com cursor.
-- Os grants somem junto com as funções.
--
-- Escrita à mão (o drizzle-kit não gera funções).
drop function app.followers_of(uuid, integer, integer);
--> statement-breakpoint
drop function app.following_of(uuid, integer, integer);
