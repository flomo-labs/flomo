# Avaliação de segurança e qualidade (dezembro de 2026)

Avaliação pedida na #593, feita sobre a `main` na versão 0.21.0. Só registra problemas. As correções ficam nas issues filhas.

## Resultado

Nenhum achado crítico ou alto.

| Gravidade | Achado | Issue |
| --- | --- | --- |
| Média | Não há tela de erro própria, e uma falha inesperada mostra a tela padrão do framework, em inglês | #1135 |
| Média | Ações do GitHub referenciadas por etiqueta em workflows com segredos | #1136 |
| Baixa | Primeiro acesso de conta restrita devolve erro genérico ao salvar o nome | #1137 |
| Baixa | Botão destrutivo com contraste de 4,37:1 no tema claro | #1138 |
| Baixa | Parte das ações de escrita não tem freio por usuário | #1139 |
| Baixa | Trechos repetidos em rotas e ações de servidor | #1140 |
| Baixa | Cobertura não medida e ações de servidor sem teste unitário | #1141 |

## Já cobertos por issues abertas

| Tema | Issue |
| --- | --- |
| Limite por IP nas rotas públicas que consultam o catálogo | #337 |
| Configuração do Supabase Auth em produção | #338 |
| Limite de envio de foto compartilhado entre instâncias | #751 |
| `shadcn` em dependências de produção | #489 |
| Alerta do minimatch 3.x | #262 |
| Versão do Node na CI e na Vercel | #129 |
| Consumo de CPU na importação | #656 |
| Peso dos comentários na página do título | #536 |
| Índices e escala de consultas | #931, #376, #386 |
| Opção de alto contraste | #791 |
| Chamadas ao TMDB sem resposta | #1083 |

O `pnpm audit` não apontou vulnerabilidades nesta data, então vale reavaliar se #489 e #262 ainda têm o que corrigir.

## Segurança

| Área | Como foi conferida | Situação |
| --- | --- | --- |
| Autenticação e sessão | Leitura das ações de login, cadastro, senha, volta do Google e exclusão de conta | Sem achado novo. O cadastro não revela se o e-mail tem conta, o destino depois do login só aceita caminhos do próprio site e ações sem volta pedem entrada recente |
| RLS, grants e funções | Catálogo do Postgres num Supabase local com todas as migrations | Todas as tabelas com RLS. Nenhum grant de tabela para `anon`. Funções `security definer` com `search_path` fixo e execução revogada do padrão. O catálogo só é gravado pelo papel do servidor |
| Rotas e ações de servidor | Leitura das rotas em `src/app/api/` e amostra das ações | Rotas do agendador e de e-mail protegidas por segredo ou token assinado. Ver #1137 e #1139 |
| Arquivos do usuário | Leitura do processamento de foto, da geração de imagens e dos contratos da importação | Sem achado. A foto é reprocessada com limite de pixels, o download de imagens só aceita origens conhecidas e a importação tem limites no contrato |
| Privacidade e dados pessoais | Leitura da exportação, da exclusão e da configuração do Sentry | Sem achado. O Sentry remove parâmetros de consulta, dados da requisição e rastros |
| Segredos | Busca por padrões de chave em todo o histórico do git | Só valores de exemplo |
| Dependências | `pnpm audit` e alertas do Dependabot | Sem alerta aberto |
| Cabeçalhos e CSP | Leitura de `src/lib/security-headers.ts` | Sem achado. O `unsafe-inline` é uma escolha documentada no próprio arquivo |
| CI | Leitura dos workflows | Sem `pull_request_target`. Ver #1136 |

## Qualidade

| Área | Como foi conferida | Situação |
| --- | --- | --- |
| Camadas | `pnpm lint` | Passou |
| Tipos, testes e build | `scripts/check.sh` completo | Passou em todas as etapas |
| Duplicação | Busca no código | Ver #1140 |
| Tamanho de arquivos | Contagem de linhas | Observação sem issue: `tmdb/provider.ts`, `library-repository.ts`, `import-repository.ts`, `search-combobox.tsx` e `import/apply.ts` passam de 800 linhas. Vale dividir quando forem alterados |
| Cobertura | Medição pontual com os testes unitários | 44% das linhas. Ver #1141 |
| Tratamento de erros | Leitura de rotas, ações e telas | Ver #1135 e #1137 |
| Acessibilidade | axe (WCAG 2 A e AA) em telas públicas, logadas e de título, com o app rodando local | Só o contraste da #1138 |

## Fora do escopo desta rodada

- Painéis de produção (Supabase, Vercel, Sentry e Cloudflare), incluindo os advisors do Supabase: a avaliação não consultou a produção.
- Code scanning e secret scanning do GitHub: sem acesso na sessão usada. Os segredos foram procurados no histórico.
- Skills `security-review` e `code-review`: revisam mudanças pendentes, não o repositório inteiro. A revisão foi manual.
- Teclado, leitor de tela e larguras de celular: o axe não cobre.
- Desempenho sob carga: não houve nova medição.
