-- Funcionalidade `calendario` (#86, #741): a chave usada pelo código
-- (`featureEnabled`) precisa existir em `early_access_features` para aparecer em
-- /admin. Nasce desligada (`off`). Quem administra libera depois para o acesso
-- antecipado. Só acrescenta uma linha: compatível com o código em produção.
INSERT INTO "early_access_features" ("key", "name", "description", "state")
VALUES (
  'calendario',
  'Calendário de lançamentos',
  'Próximos episódios e filmes da biblioteca na aba Em breve.',
  'off'
)
ON CONFLICT ("key") DO NOTHING;
