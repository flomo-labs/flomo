# Extensão do Flomo (#226)

Marca no Flomo o que foi assistido no Prime Video, depois de uma confirmação.
Manifest V3, para Chrome e Edge.

## Gerar e carregar

1. `pnpm build:extensao` gera `extensao/dist`. Para um Flomo local: `FLOMO_URL=http://localhost:3000 pnpm build:extensao`.
2. Abrir `chrome://extensions` (ou `edge://extensions`) e ligar o modo do desenvolvedor.
3. "Carregar sem compactação" e escolher `extensao/dist`.
4. Gerar um token em Configurações > Extensão do navegador e conectar pelo ícone da extensão. A tela exige a funcionalidade `extensao`.

## Como funciona

| Arquivo              | Papel                                                  |
| -------------------- | ------------------------------------------------------ |
| `src/prime-video.ts` | lê o título, o episódio e o tempo na página            |
| `src/detector.ts`    | decide o que está tocando a partir das leituras        |
| `src/popup.ts`       | conexão, confirmação e escolha entre títulos           |
| `src/background.ts`  | guarda o token e chama `POST /api/extensao/assistidos` |

- O título e o episódio só existem na página com os controles do player à vista. Sem título no player, nada é reconhecido.
- Na troca automática o endereço não muda. Outra duração, ou o tempo voltando ao início, depois de 80% do anterior, sugere o episódio seguinte, com os números editáveis.
- Nada é marcado sem o clique em "Marcar como assistido". Não há marcação automática.
- O token fica em `chrome.storage.local`, fora do alcance das páginas. "Desconectar" apaga tudo o que a extensão guardou.
- Um seletor que mude no Prime Video fica em `src/prime-video.ts`.

## Teste manual

| Passo                                         | Esperado                                                |
| --------------------------------------------- | ------------------------------------------------------- |
| Conectar com um token revogado                | mensagem de token inválido                              |
| Filme: dar play, mover o mouse, abrir o popup | título e "Filme"                                        |
| Série: o mesmo                                | temporada e episódio do player                          |
| Esconder os controles e abrir o popup         | o mesmo título, com o tempo atualizado                  |
| Deixar trocar de episódio                     | o seguinte, sugerido, e o anterior em "Assistido antes" |
| Passar de 80%                                 | aviso "1" no ícone                                      |
| Página inicial com trailer tocando            | nada reconhecido                                        |

No Chrome, o roteiro passou numa conta real em 27/12/2026. No Edge 159, o
pacote foi conferido em 27/12/2026 com uma página de player e uma API
simuladas (conectar, série, filme homônimo, escolha e desconectar). Numa conta
real do Prime Video no Edge ainda falta testar.

## Publicação nas lojas

Textos, permissões, declarações de dados e ordem de envio estão em
[`loja.md`](loja.md). O pacote é o conteúdo de `extensao/dist` compactado, com
o `manifest.json` na raiz do zip. Cada envio novo pede uma `version` maior no
`manifest.json`.
