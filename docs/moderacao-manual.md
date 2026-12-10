# Moderação manual (canal mínimo de denúncia)

Procedimento provisório da #483, até a moderação completa (#89: fila, papéis e ações no app). Vale para quem administra o banco do Flomo.

## Como a denúncia chega

Cada comentário de outra pessoa e cada perfil de outra pessoa têm o botão **Denunciar**, que abre o e-mail do aplicativo de e-mail da pessoa, já endereçado ao contato do Flomo (`contactEmail` em [`src/content/legal.ts`](../src/content/legal.ts)), com assunto e o texto abaixo preenchidos. A pessoa só escreve o motivo e envia.

- **Comentário:** o e-mail traz o endereço da página, o nome de usuário (handle) do autor e o `id` do comentário.
- **Perfil:** o e-mail traz o endereço do perfil e o nome de usuário (handle).

Não há tabela de denúncias nem tela de administração. Quem denuncia não recebe confirmação dentro do app; a resposta vem por e-mail.

## O que fazer ao receber uma denúncia

1. Abrir o conteúdo denunciado (usuário logado) e confirmar se infringe os Termos de uso.
2. Se infringe, agir como abaixo, no banco do ambiente certo (produção só com cuidado e conferindo o `id` antes).
3. Responder a quem denunciou, sem expor dados da outra pessoa.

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

## O que ainda não existe (#89)

Fila de denúncias no app, papel de moderador, ações pela tela, aviso a quem foi moderado, silenciar, e denunciar listas (#484).
