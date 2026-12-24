---
name: contracts-dependencia
description: Como adicionar uma dependência permitida em src/contracts/ (allowlist do ESLint). Use quando contracts/ precisar importar um pacote novo.
---

`src/contracts/` precisa rodar em Node, no navegador e em React Native, por isso o ESLint só deixa importar `zod`, outros arquivos de `contracts/` e caminhos relativos.

1. Confirme que o pacote roda nas três plataformas. Se não roda, ele não pertence a `contracts/`: não use `eslint-disable` nem mova o código para outro lugar para escapar da regra.
2. Se roda, acrescente um lookahead `(?!nome-do-pacote(/|$))` ao `regex` do bloco de `contracts/` em `eslint.config.mjs`.
3. Justifique a escolha no PR.
4. Confirme que a regra continua barrando outros pacotes: um arquivo temporário em `src/contracts/` que importa outro pacote tem que falhar em `pnpm lint`. Apague o arquivo depois.

Mudanças em `eslint.config.mjs` afetam todos os agentes e vão em PR própria.
