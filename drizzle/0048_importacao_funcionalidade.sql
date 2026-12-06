-- Funcionalidade `importacao` (#224): a chave usada pelo código (`featureEnabled`)
-- precisa existir em `early_access_features` para aparecer em /admin. Nasce
-- desligada (`off`); quem administra libera depois para o acesso antecipado.
-- Só acrescenta uma linha: compatível com o código em produção.
INSERT INTO "early_access_features" ("key", "name", "description", "state")
VALUES (
  'importacao',
  'Importar histórico',
  'Trazer o histórico do TV Time e do Letterboxd para a própria conta.',
  'off'
)
ON CONFLICT ("key") DO NOTHING;
