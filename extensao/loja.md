# Publicação da extensão (#1070)

Primeiro não listada, para o acesso antecipado. Pública só depois de 14 dias sem
bug crítico, conforme `docs/criterios-de-release.md`.

## Antes de enviar

1. A épica da extensão precisa estar na `main`: a análise usa a API e a
   política de privacidade de produção.
2. Conta de teste do Flomo em produção, com a funcionalidade `extensao`
   liberada. E-mail e senha vão só nas notas de teste da loja, nunca no
   repositório.
3. Vídeo curto da marcação numa conta real do Prime Video, para as notas de
   teste.

## Ficha

| Campo       | Texto                                              |
| ----------- | -------------------------------------------------- |
| Nome        | Flomo                                              |
| Resumo      | Marque no Flomo o que você assiste no Prime Video. |
| Categoria   | Entretenimento                                     |
| Idioma      | Português (Brasil)                                 |
| Site        | https://www.flomo.com.br                           |
| Suporte     | contato@flomo.com.br                               |
| Privacidade | https://www.flomo.com.br/privacidade               |

Descrição:

> Marque no Flomo o que você assiste no Prime Video, sem digitar.
>
> Com o vídeo aberto, clique no ícone da extensão: ela mostra o título e, nas
> séries, a temporada e o episódio. Um clique marca como assistido no Flomo.
>
> - Nada é marcado sem a sua confirmação.
> - Com mais de um título de mesmo nome, você escolhe qual é.
> - Só o título, a temporada, o episódio e a duração do que você pedir para
>   marcar são enviados. O endereço da página não é enviado.
>
> É preciso ter uma conta no Flomo com acesso à extensão e gerar um token em
> Configurações > Extensão do navegador. A extensão está em acesso antecipado.
>
> O Flomo não tem vínculo com a Amazon. Prime Video é marca de seu
> proprietário.

Imagens: ícone 128×128 (gerado pelo build), três capturas de 1280×800, imagem
promocional de 440×280 e, no Edge, logo de 300×300. As capturas usam títulos
fictícios e não mostram o Prime Video.

## Privacidade na loja

Finalidade única:

> Marcar como assistido, na conta Flomo da pessoa e depois da confirmação dela,
> o filme ou episódio que está no player do Prime Video.

| Permissão                      | Justificativa                                                                                                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `storage`                      | Guardar o token de acesso, o título escolhido quando há homônimos e o que já foi marcado.                     |
| `https://www.primevideo.com/*` | Ler no player o título, a temporada, o episódio e o tempo do vídeo. A extensão não clica nem altera a página. |
| `https://www.flomo.com.br/*`   | Enviar ao Flomo o que a pessoa pediu para marcar.                                                             |

- Código remoto: não.
- Dados coletados: informações de autenticação (o token) e conteúdo de sites
  (título, temporada, episódio e duração lidos do player). Histórico da Web não
  entra, porque nenhum endereço ou visita é enviado.
- Certificações: os dados não são vendidos a terceiros, não são usados para fim
  alheio à finalidade única e não servem para análise de crédito.

## Notas de teste (em inglês, para a análise)

> Flomo is a Brazilian TV and movie tracker (UI in Portuguese).
>
> 1. Sign in at https://www.flomo.com.br with the test account below.
> 2. Open Settings > "Extensão do navegador", create a token and copy it.
> 3. Click the extension icon, paste the token, tick the consent box and press
>    "Conectar".
> 4. On https://www.primevideo.com, play a movie or episode (a Prime Video
>    account is required) and move the mouse so the player shows the title.
> 5. Click the extension icon and press "Marcar como assistido". The title
>    appears as watched in the Flomo library.
>
> The extension only reads the player. Nothing is sent without that click.

## Envio

|                      | Chrome Web Store                              | Edge Add-ons                                          |
| -------------------- | --------------------------------------------- | ----------------------------------------------------- |
| Painel               | https://chrome.google.com/webstore/devconsole | https://partner.microsoft.com/dashboard/microsoftedge |
| Taxa                 | única, US$ 5                                  | sem taxa                                              |
| Visibilidade inicial | Não listado                                   | Hidden                                                |

## Depois do período de teste

- Liberar a funcionalidade `extensao` para todas as contas.
- Mudar a visibilidade para pública nas duas lojas.
- Em `/em-breve`, marcar como lançada a ideia abaixo (criada ou ajustada na
  moderação): "Extensão do navegador: marque no Flomo o que assiste no Prime
  Video, no Chrome ou no Edge."
- Registrar no CHANGELOG a abertura para todos.
