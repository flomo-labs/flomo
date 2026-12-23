#!/usr/bin/env bash
# Roda as mesmas checagens do job "verify" da CI (.github/workflows/ci.yml).
# Uso: scripts/check.sh [--rapido]
#   --rapido  pula o build (usado pelo Stop hook, que roda a cada fim de turno).
#             Antes de abrir PR, rode sem a opção.
# Testes de integração rodam se DATABASE_URL_TEST estiver definida. Sem ela, o
# script tenta preparar um Postgres descartável (serviço local, banco flomo_ci,
# scripts/ci/supabase-stub.sql e migrations). Se não houver Postgres, a etapa
# aparece como PULOU no resumo, com o motivo.
set -u
cd "$(dirname "$0")/.."

rapido=0
[ "${1:-}" = "--rapido" ] && rapido=1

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

# Prepara o banco descartável dos testes de integração, quando há Postgres local
# (sessão na nuvem). Define DATABASE_URL_TEST e DATABASE_URL_MIGRATIONS. Usa só
# a senha de teste do banco local, nunca um banco real.
preparar_banco_de_teste() {
  command -v pg_isready >/dev/null 2>&1 || { motivo_sem_banco="Postgres não instalado"; return 1; }
  if ! pg_isready -q 2>/dev/null; then
    service postgresql start >/dev/null 2>&1 || true
    for _ in 1 2 3 4 5 6 7 8 9 10; do pg_isready -q 2>/dev/null && break; sleep 1; done
  fi
  pg_isready -q 2>/dev/null || { motivo_sem_banco="Postgres não iniciou"; return 1; }
  local url="postgres://postgres:postgres@localhost:5432/flomo_ci"
  su postgres -c "psql -qtAc \"alter user postgres password 'postgres'\"" >/dev/null 2>&1 || { motivo_sem_banco="sem acesso de administrador ao Postgres"; return 1; }
  su postgres -c "psql -qtAc \"select 1 from pg_database where datname='flomo_ci'\"" | grep -q 1 \
    || su postgres -c "createdb flomo_ci" >/dev/null 2>&1 || { motivo_sem_banco="não criou o banco flomo_ci"; return 1; }
  PGPASSWORD=postgres psql -h localhost -U postgres -d flomo_ci -v ON_ERROR_STOP=1 -q \
    -f scripts/ci/supabase-stub.sql >/dev/null 2>&1 || true
  DATABASE_URL_MIGRATIONS="$url" pnpm db:migrate >/dev/null 2>&1 || { motivo_sem_banco="migrations falharam"; return 1; }
  export DATABASE_URL_TEST="$url" DATABASE_URL_MIGRATIONS="$url"
}

motivo_sem_banco="DATABASE_URL_TEST não definida"
[ -n "${DATABASE_URL_TEST:-}" ] || preparar_banco_de_teste || true

etapa "lint" pnpm lint
etapa "typecheck" pnpm typecheck
etapa "testes unitários" pnpm test
etapa "sequência das migrations" node scripts/ci/migrations-sequencia.mjs
etapa "migrations em dia com o schema" migrations_em_dia

if [ -n "${DATABASE_URL_TEST:-}" ]; then
  etapa "testes de integração" pnpm test:integration
else
  resultados+=("PULOU   testes de integração ($motivo_sem_banco)")
fi

if [ "$rapido" -eq 1 ]; then
  resultados+=("PULOU   build (--rapido)")
else
  etapa "build" pnpm build
fi

echo
echo "===== Resumo ====="
printf '%s\n' "${resultados[@]}"
if [ "$falhou" -eq 0 ]; then
  echo "RESULTADO: PASSOU"
else
  echo "RESULTADO: FALHOU"
fi
exit "$falhou"
