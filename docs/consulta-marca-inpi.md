# Consulta da marca Flomo no INPI (#157)

> **Levantamento preliminar, não é parecer jurídico.** Reúne o que se sabe sem acesso à base do INPI e o passo a passo para fazer a consulta. O resultado da consulta e a decisão de registrar ficam registrados na issue #157.
> Pontos marcados com (confirmar) não foram verificados em fonte oficial: o ambiente de pesquisa não alcançou gov.br.

## Por que fazer

Registrar o domínio `flomo.com.br` não protege a marca. No Brasil o direito à marca nasce do registro no INPI, e o critério de prioridade é quem deposita primeiro. O item de marca em `docs/criterios-de-release.md` depende desta consulta.

## Classes de Nice a consultar

O INPI usa a Classificação de Nice (11ª edição, versão 2020; confirmar se já há versão mais nova). Para o Flomo, as classes com mais chance de colisão são:

| Classe | O que cobre | Por que importa |
| --- | --- | --- |
| 9 | Software e aplicativos baixáveis | Futuros apps mobile |
| 42 | Software como serviço (SaaS), plataforma web não baixável | A aplicação web de hoje |
| 41 | Entretenimento, informação e recomendações sobre filmes e séries | Descoberta e acompanhamento de títulos |
| 38 | Comunicação, fóruns e mensagens online | Só se houver comentários, comunidade ou redes sociais fortes (menor prioridade) |

Para a consulta, olhe as quatro. Para um eventual depósito, o mínimo provável é 42 e 9, com 41 a avaliar (cada classe é cobrada separadamente).

## Achados públicos preliminares (não substituem a base do INPI)

- Existe um aplicativo de notas chamado **flomo** (App Store, desenvolvedor Shanghai Xiandi Network Technology Co., Ltd.), com atuação internacional. É de outro segmento (notas), mas está na mesma classe 9/42 por ser software. Se tiver registro ou pedido no Brasil nessas classes, é o principal risco de oposição ou de indeferimento. Verificar na base do INPI se há titular com "flomo" no Brasil.
- Não se encontrou, por busca web, nenhum outro uso de "Flomo" para séries e filmes. Isso não é prova de ausência: a busca web não substitui a base do INPI.
- Em arquivos do projeto, "UpNext" foi nome antigo; não entra na consulta (ADR-002).

## Passo a passo manual (Renato)

1. Acesse a busca de marcas do INPI (portal gov.br/inpi, "Pesquisa de marcas"; a consulta básica é gratuita e funciona sem cadastro, confirmar).
2. Pesquise por **Marca**, com tipo "exata", depois "radical" (e termos próximos: `flomo`, `flommo`, `flomu`, `fllomo`, `phlomo`).
3. Refine por classe de Nice: 9, 42, 41, 38. Anote para cada resultado: número do processo, titular, situação (registro em vigor, pedido, arquivado, indeferido), classe e data de depósito.
4. Considere também semelhança fonética e de significado, não só grafia igual. O INPI analisa conjunto da marca, não só o nome.
5. Complemente com buscas em App Store, Google Play, Google e registros de domínio/redes (`@flomo` etc.).
6. Opcional: consulta na base global da WIPO (Global Brand Database) para ver titulares internacionais.
7. Registre o resultado na issue #157 (tabela com o que achou, mesmo se "nada encontrado") e a decisão.

## Resultado da consulta no INPI (2026-12-09)

Busca pública anônima (pePI, "Marca", tipo radical, sem filtro de classe), base atualizada até 2026-12-08, feita pelo Renato com apoio do Claude.

| Termo | Resultado |
| --- | --- |
| `flomo` | 11 processos, nenhum nas classes 9, 42, 41 ou 38 |
| `flommo` | nenhum resultado |
| `phlomo` | nenhum resultado |

Processos de `flomo`:

| Processo | Marca | Situação | Titular | Classe |
| --- | --- | --- | --- | --- |
| 816174032 | FLOMO | Registro em vigor | Flomo Plastics Industrial Co., Ltd. | 16 |
| 815521901, 816304858 | FLOMO | Arquivado | empresas brasileiras (1990, 1991) | 16 |
| 816174040, 816174059, 816742456 | FLOMO / FLOMO WORLD | Extinto | Flomo Plastics Industrial Co., Ltd. | 28, 25, 40 |
| 823555062, 906553164 | FLOMODIPINA, CIFLOMON | Arquivado | indústrias farmacêuticas | 5 |
| 825804868 | FLOMOATHER SUPER SOL SUPERMERCADO | Arquivado | comércio de alimentos | 35 |
| 913022144 | FLOMO Lambrusco e Guaraná | Indeferido | Life Gourmet Com. Impor. Export Ltda - ME | 33 |
| 921362587 | Donna Flô Moda Feminina | Indeferido | pessoa física | 35 |

Leitura preliminar: o único registro em vigor é de outro ramo (classe 16, 1991). Nada para software, SaaS ou entretenimento, e o app de notas flomo não aparece com registro no Brasil. Isso não garante que a marca será registrada: o INPI faz nova busca e exame técnico no pedido. ### Lojas de apps e WIPO (2026-12-09)

- **Google Play (Brasil):** o app "flomo Card Notes" (desenvolvedor flomo, 10 mil+ downloads, compras no app) aparece na busca. Nada de Flomo para séries e filmes.
- **App Store:** a busca web da loja não pôde ser consultada nesta verificação. O app de notas flomo existe na loja (desenvolvedor Shanghai Xiandi Network Technology Co., Ltd.).
- **WIPO Global Brand Database** (busca "flomo", 85 resultados, só os primeiros foram lidos): FLOMO registrada na Nova Zelândia (classe 22, 2024) e marcas antigas e expiradas da Flomo Plastics (classes 16, 28; Brasil e Peru). Nenhum titular lido nas classes de software. A lista completa não foi percorrida.

Risco a acompanhar: o app de notas flomo atua na mesma categoria de software em escala internacional. Mesmo sem registro visto no Brasil, ele pode depositar aqui a qualquer momento e é o principal concorrente de nome.

Falta checar variantes adicionais (ex.: `flomu`), a lista completa da WIPO e a busca por titular.

## Decisão (Renato, 2026-12-09)

Seguir com o nome Flomo. Trocar o nome depois não é um problema para o projeto, então não há pressa em depositar a marca agora; o depósito pode ser reavaliado antes de investir em divulgação paga, de lançar os apps mobile ou se o app de notas flomo passar a atuar no Brasil.

## Como decidir o depósito (referência)

- **Sem conflito nas classes 9/42/41:** vale depositar antes de divulgar o produto (primeiro a depositar tem prioridade). O depósito é feito no sistema e-INPI, com cadastro e emissão de GRU.
- **Conflito com marca em vigor nas mesmas classes:** avaliar convivência, outra grafia ou outro nome antes de investir em divulgação. Aqui vale consultar um agente de propriedade industrial.
- **Custo (confirmar na tabela oficial do INPI):** fontes de 2026 indicam entre R$ 440 e R$ 1.720 por classe, com desconto de 50% para pessoa física e MEI sem participação em empresa do ramo; desde setembro de 2025 o pagamento seria único no protocolo. Valores antigos citados na web (R$ 142 / R$ 355) parecem desatualizados.
- **Prazo:** o exame leva em média vários meses, com publicação para oposição de terceiros. O depósito dá a data de prioridade.
- **Titular:** definir se será pessoa física ou futura empresa (muda taxa e quem fica dono da marca).

## Fora do alcance deste levantamento

Análise de colisão feita por advogado ou agente de PI, estratégia de proteção internacional e eventual depósito. Essas ações são do Renato.
