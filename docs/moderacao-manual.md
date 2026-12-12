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

Conferir o perfil, depois limpar só o campo ofensivo (nome de exibição e bio vazios valem "sem nome" e "sem bio"):

```sql
update public.profiles
set bio = null
where handle = '<handle>';
```

O mesmo vale para `display_name` e `avatar_url`. Para foto enviada, depois de limpar `avatar_url`, apague também o arquivo em Storage > `avatars` > pasta com o id do perfil (a foto continua acessível por quem tem o endereço até lá). Para um handle ofensivo, troque por um provisório (`u_` mais 12 letras e números minúsculos); a pessoa escolhe outro na próxima entrada.

## Papéis de admin e moderador (#671)

Quem administra o banco concede `admin` por SQL, no ambiente certo (nunca no repositório, sem dado pessoal):

```sql
insert into public.user_roles (user_id, role) values ('<id do perfil>', 'admin');
```

Quem é `admin` atribui e remove `moderator` pelo nome de usuário, com as funções `app.moderator_assign('<nome de usuário>')` e `app.moderator_remove('<id>')` (a tela de administração vem em issue própria). `admin` tem tudo; `moderator` só tem o que `app.moderator_grant('<id>', '<permissão>')` der e `app.moderator_revoke` tirar (`reports`, `curation`, `sanctions`; lista em `src/contracts/moderation.ts`). Cada mudança de papel ou permissão é registrada em `public.role_audit` (quem fez, quando); mudanças feitas direto no banco aparecem sem autor. Lê as denúncias quem tem a permissão `reports` e quem é admin.

## O que ainda não existe (#89)

Fila de denúncias no app, ações pela tela, aviso a quem foi moderado, silenciar, e denunciar listas (#484).
