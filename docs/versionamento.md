# Versionamento e changelog

Fonte única da versão: o campo `version` do `package.json`. App, tag, release e changelog derivam dele. O número usa [SemVer](https://semver.org/lang/pt-BR/) `X.Y.Z` puro; "beta" é só um rótulo na interface ("Flomo 0.9.0 beta"), nunca sufixo do número. O `1.0.0` fica reservado para a primeira versão pública.

## O que incrementa cada número

| Número | Sobe quando | Exemplos |
|---|---|---|
| MAJOR (X) | Quebra o que o usuário ou a integração já usa, ou marco de produto (lançamento público). Só depois do 1.0.0. | Remover uma área do app; mudar o formato de dados exportados |
| MINOR (Y) | Funcionalidade nova compatível, ou mudança relevante de comportamento ou visual. No pré-1.0, também a quebra de compatibilidade. | Recuperar senha; tema claro; importação do TV Time |
| PATCH (Z) | Correção sem funcionalidade nova: bug, texto, acessibilidade, desempenho. | Corrigir cursor de mão em abas |

- Ao subir um número, os da direita voltam a zero (`0.9.3` → `0.10.0`). Os números são inteiros: `0.10.0` vem depois de `0.9.0`.
- Documentação, CI, testes, refatoração e dependências não geram versão por si; entram na próxima que sair.
- Uma migration isolada não define o número: vale o impacto para o usuário.

## Changelog (`CHANGELOG.md`)

Formato [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), em português do Brasil, com acentuação.

1. **Quem:** o autor do PR escreve a entrada no mesmo PR, em `## [Não lançado]`. PR que muda algo visível ao usuário, ou que exige ação de quem desenvolve, não está pronto sem ela.
2. **Seções** (só as com itens, nesta ordem): Adicionado, Alterado, Corrigido, Removido, Segurança. Em Segurança, sem detalhar a vulnerabilidade antes de corrigida e implantada (o repositório é público).
3. **Uma linha por mudança**, frase curta, terminando com o PR entre parênteses: `(#123)`. A issue fica ligada ao PR (`Closes #N`).
4. **Linguagem do usuário:** diga o que mudou para quem usa, não como foi feito.
5. **Entra:** o que o usuário percebe e o que exige ação de quem desenvolve ou hospeda (variável de ambiente nova, migration com cuidado, mudança de URL de login), com prefixo **"Para quem desenvolve:"**.
6. **Não entra:** refatoração, testes, CI, dependências sem efeito visível, ajuste de documentação. Se o PR só tem isso, escrever "sem mudança no changelog" na descrição.
7. **Quebra de compatibilidade:** item começa com **"Atenção:"** e explica o que fazer.
8. Sem segredos, e-mails pessoais, caminhos locais, estratégia ou valores de proteção; sem o nome antigo do produto.
9. Cada versão tem link de comparação no rodapé (`compare/A...B`, com o "v" só nas tags antigas, de `v0.9.0` a `v0.12.4`).

## Como fazer uma release

Por release, não por PR: os PRs só alimentam "Não lançado". A release é um PR próprio (`chore: release X.Y.Z`), mesclado como os demais (merge commit), que:

1. sobe `version` no `package.json`;
2. renomeia `[Não lançado]` para `[X.Y.Z] - AAAA-MM-DD`, abre um novo `[Não lançado]` vazio e atualiza os links do rodapé.

Ao mesclar na `main`, o workflow **Release** (`.github/workflows/release.yml`) faz o resto sozinho: lê a versão do `package.json`, extrai do `CHANGELOG.md` o trecho dela, cria a tag anotada `X.Y.Z` sobre o merge commit e publica o GitHub Release com esse trecho como notas. Quem decide o número é quem mescla o PR de release; o workflow nunca escolhe nem incrementa versão.

- **Tag sem "v".** A tag oficial é o número puro (`1.0.0`), igual ao `package.json`. As tags antigas (`v0.9.0` a `v0.12.4`) e as pré-releases da `develop` (`v0.13.0-beta.N`) continuam como estão.
- **Falha em vez de adivinhar.** O workflow falha, sem criar nada, se a versão não for `X.Y.Z` ou se o changelog não tiver a seção da versão (ou ela estiver vazia). Se a versão já saiu (existe a tag `X.Y.Z`, a tag antiga `vX.Y.Z` ou o Release), por exemplo num PR de dependência que só mexeu no `package.json`, ele apenas avisa e termina; se a tag existe mas o Release não, ele cria o Release que faltou.
- **Tag criada à mão.** O workflow **Verificar tag** roda em tag `X.Y.Z` criada fora do workflow Release (tags criadas com o token do Actions não disparam outros workflows; o Release já faz a mesma verificação) e falha se ela não bater com o `package.json` do commit marcado ou se o changelog não tiver a seção.
- **Aviso de changelog.** O workflow **Aviso de changelog** mostra um aviso (não bloqueia) quando o PR altera código em `src/` e não toca o `CHANGELOG.md`. PR de release e PR sem código em `src/` (docs, testes, CI) ficam de fora.
- **Sentry.** O erro enviado ao Sentry leva a versão do `package.json` como `release` (o mesmo valor de `NEXT_PUBLIC_APP_VERSION`, definido em `next.config.ts` no build; não há variável nova na Vercel). Envio de mapas de código não existe hoje e não faz parte do fluxo.
- **Proteção das tags** (configuração do repositório, não de código): em Settings > Rules > Rulesets, um ruleset de tags para `refs/tags/[0-9]*` e `refs/tags/v*` com "Restrict deletions" e "Block force pushes" (e "Restrict updates"). O workflow Release só cria tags novas, então a proteção não atrapalha. Se a proteção também restringir criação, libere o GitHub Actions como bypass.
- **Pré-releases da `develop`** (`vX.Y.Z-beta.N`): não se criam novas desde 2026-12-05, quando os PRs passaram a ir direto para a `main`. Se a `develop` for retomada, atualizar esta seção antes; as pré-releases voltariam a ser manuais, com ok de quem decide.

## Hotfix

Branch `fix/curto-nome` a partir da `main`, PR normal, entrada em "Corrigido", release com PATCH (`0.9.0` → `0.9.1`) logo em seguida, pelo mesmo fluxo de release acima (tag e GitHub Release saem ao mesclar). Não há branch de manutenção: só existe uma versão em produção.

## Onde a versão aparece

- Rodapé de Configurações: "Flomo X.Y.Z beta", lida de `NEXT_PUBLIC_APP_VERSION`, definida em `next.config.ts` a partir do `package.json`. Não preencher a variável à mão.
- O diálogo "O que há de novo" (#230) lê essa mesma versão; o changelog é o registro completo e o diálogo mostra o resumo ao usuário.
- `/em-breve` (ideias no banco, status mudado pela moderação, #265) é o que vem; o changelog é o que saiu. Ao entregar um item do roadmap, mude o status dele para lançado no banco e registre no changelog, no mesmo PR. A ordem da página reflete a proximidade de lançamento (o item 1 é o mais próximo de sair) e deve ser revisada sempre que uma funcionalidade mudar de estágio (planejado, em desenvolvimento, em acesso antecipado, lançado).
