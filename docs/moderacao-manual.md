# Moderação manual (canal mínimo de denúncia)

Procedimento provisório, até a moderação completa (#89: fila, papéis e ações no app). Vale para quem administra o banco do Flomo.

## Como a denúncia chega

Cada comentário de outra pessoa e cada perfil de outra pessoa têm o botão **Denunciar** (#796), que abre um diálogo com motivo e texto livre opcional. A denúncia é gravada na tabela `reports` (#795), aberta, com quem denunciou, o alvo e o dono do alvo. Quem administra lê as denúncias direto no banco do ambiente (por exemplo `select * from public.reports where status = 'open' order by created_at`); a fila de denúncias está em `/admin/denuncias` (#798), para quem tem a permissão `reports`; o SQL abaixo serve só como alternativa. Quem denuncia recebe só a confirmação "Denúncia enviada" no app; qualquer retorno a essa pessoa é por e-mail, sem expor dados da outra.

## O que fazer ao receber uma denúncia

1. Abrir o conteúdo denunciado (usuário logado) e confirmar se infringe os Termos de uso.
2. Se infringe, agir como abaixo, no banco do ambiente certo (produção só com cuidado e conferindo o `id` antes).
3. Marcar a denúncia como resolvida ou descartada no banco e, se couber, responder a quem denunciou, sem expor dados da outra pessoa.

## Remover um comentário

A situação de moderação só muda por quem entra no banco como `postgres` (o gatilho `guard_comment_moderation` recusa o autor). Primeiro confira o comentário:

```sql
select id, user_id, body, moderation_status
from public.comments
where id = '<id do comentário>';
```

Depois altere a situação: `hidden` esconde enquanto se avalia; `removed` é a remoção por abuso. Em ambos o comentário some para os outros e o autor vê o aviso "Oculto pela moderação".

```sql
update public.comments
set moderation_status = 'removed'
where id = '<id do comentário>';
```

Para reverter, volte a `published`.

## Tirar conteúdo de um perfil

A limpeza é feita pelo app (#817): quem tem a permissão `reports` age sobre a denúncia do perfil, com motivo, em `/admin/denuncias` (botão Limpar perfil, #818), e a ação gera registro, aviso e contestação. Não altere o perfil por SQL: a mudança direta não gera registro nem aviso.

Se o app não conseguir apagar o arquivo de uma foto removida (o erro vai para o Sentry), apague em Storage > `avatars` > pasta com o id do perfil. A foto continua acessível por quem tem o endereço até lá.

## Papéis de admin e moderador (#671)

Quem administra o banco concede `admin` por SQL, no ambiente certo (nunca no repositório, sem dado pessoal):

```sql
insert into public.user_roles (user_id, role) values ('<id do perfil>', 'admin');
```

Quem é `admin` atribui e remove `moderator` pelo nome de usuário, com as funções `app.moderator_assign('<nome de usuário>')` e `app.moderator_remove('<id>')` (a tela de administração vem em issue própria). `admin` tem tudo; `moderator` só tem o que `app.moderator_grant('<id>', '<permissão>')` der e `app.moderator_revoke` tirar (`reports`, `curation`, `sanctions`; lista em `src/contracts/moderation.ts`). Cada mudança de papel ou permissão é registrada em `public.role_audit` (quem fez, quando); mudanças feitas direto no banco aparecem sem autor. Lê as denúncias quem tem a permissão `reports` e quem é admin.

## Ideias de /em-breve

Quem tem a permissão `ideas` cuida das sugestões em `/admin/ideias` (#934): publicar, recusar com motivo ou fundir o que está em análise, mudar o andamento das publicadas e ordenar a página.

## O que ainda não existe (#89)

Silenciar, e denunciar listas (#484).
