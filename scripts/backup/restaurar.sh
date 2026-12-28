#!/usr/bin/env bash
# Restaura um backup do R2 em um banco Supabase NOVO e vazio (docs/deploy.md,
# parte J). Uso: restaurar.sh <arquivo.tar.gz.age> <chave-privada-age>
# A URL do banco de destino vem em DESTINO_DB_URL (Session pooler, porta 5432).
set -euo pipefail

arquivo="${1:?informe o arquivo do backup (.tar.gz.age)}"
chave="${2:?informe o arquivo da chave privada do age}"
: "${DESTINO_DB_URL:?defina DESTINO_DB_URL com a URL do banco de destino}"

umask 077
trabalho="$(mktemp -d)"
trap 'rm -rf "$trabalho"' EXIT

age -d -i "$chave" "$arquivo" | tar -xz -C "$trabalho"
cd "$trabalho/dump"

# Nunca por cima de um banco em uso.
tabelas="$(psql "$DESTINO_DB_URL" -v ON_ERROR_STOP=1 -At -c "select count(*) from pg_tables where schemaname in ('public', 'drizzle')")"
if [ "$tabelas" != "0" ]; then
  echo "O banco de destino já tem tabelas. Use um projeto novo." >&2
  exit 1
fi

# O papel postgres do Supabase não pode conceder permissão sobre parâmetros.
sed '/^GRANT SET ON PARAMETER /d' roles.sql >roles.restaurar.sql

psql "$DESTINO_DB_URL" --quiet --single-transaction --set ON_ERROR_STOP=1 \
  --file roles.restaurar.sql \
  --file schema.sql \
  --command 'SET session_replication_role = replica' \
  --file data.sql \
  --command 'SET session_replication_role = origin' \
  --file gatilhos-auth.sql

psql "$DESTINO_DB_URL" -v ON_ERROR_STOP=1 -c "select
  (select count(*) from auth.users) as contas,
  (select count(*) from public.profiles) as perfis,
  (select count(*) from drizzle.__drizzle_migrations) as migrations"
echo "Restauração concluída. Siga os passos finais em docs/deploy.md, parte J."
