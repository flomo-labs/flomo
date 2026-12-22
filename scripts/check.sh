#!/usr/bin/env bash
# Roda as mesmas checagens do job "verify" da CI (.github/workflows/ci.yml).
# Uso: scripts/check.sh
# Testes de integração só rodam se DATABASE_URL_TEST estiver definida
# (Postgres descartável com scripts/ci/supabase-stub.sql e migrations aplicadas).
set -u
cd "$(dirname "$0")/.."

resultados=()
falhou=0

etapa() {
  local nome="$1"
  shift
  echo "==> $nome"
  if "$@"; then
    resultados+=("PASSOU  $nome")
  else
    resultados+=("FALHOU  $nome")
    falhou=1
  fi
}

migrations_em_dia() {
  local antes depois
  antes="$(git status --porcelain drizzle)"
  DATABASE_URL_MIGRATIONS="${DATABASE_URL_MIGRATIONS:-postgres://ci:ci@localhost:5432/ci}" \
    pnpm exec drizzle-kit check || return 1
  DATABASE_URL_MIGRATIONS="${DATABASE_URL_MIGRATIONS:-postgres://ci:ci@localhost:5432/ci}" \
    pnpm db:generate || return 1
  depois="$(git status --porcelain drizzle)"
  if [ "$antes" != "$depois" ]; then
    echo "O schema mudou sem migration. Rode pnpm db:generate e commite a pasta drizzle/."
    return 1
  fi
}

etapa "lint" pnpm lint
etapa "typecheck" pnpm typecheck
etapa "testes unitários" pnpm test
etapa "sequência das migrations" node scripts/ci/migrations-sequencia.mjs
etapa "migrations em dia com o schema" migrations_em_dia

if [ -n "${DATABASE_URL_TEST:-}" ]; then
  etapa "testes de integração" pnpm test:integration
else
  resultados+=("PULOU   testes de integração (DATABASE_URL_TEST não definida)")
fi

etapa "build" pnpm build

echo
echo "===== Resumo ====="
printf '%s\n' "${resultados[@]}"
if [ "$falhou" -eq 0 ]; then
  echo "RESULTADO: PASSOU"
else
  echo "RESULTADO: FALHOU"
fi
exit "$falhou"
