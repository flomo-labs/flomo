-- Chave da funcionalidade de enviar foto de perfil (acesso antecipado, #449):
-- nasce desligada; quem administra libera em /admin. Exibir foto (Google ou
-- enviada) vale para todos; a chave só libera enviar, trocar e remover.
INSERT INTO "early_access_features" ("key", "name", "description", "state")
VALUES (
  'foto-perfil',
  'Foto de perfil',
  'Enviar, trocar (com recorte) e remover a sua foto de perfil.',
  'off'
)
ON CONFLICT ("key") DO NOTHING;
