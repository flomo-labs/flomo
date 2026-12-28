#!/usr/bin/env bash
# Backup do banco de produção (#657): dump, criptografia e envio ao Cloudflare R2.
# Rodado por .github/workflows/backup-prod.yml. Restauração: docs/deploy.md, parte J.
#
# O repositório é público, então os logs também são: a saída das ferramentas que
# leem o banco vai para um arquivo temporário e nunca é impressa.
set -euo pipefail

exigir() {
  for nome in "$@"; do
    if [ -z "${!nome:-}" ]; then
      echo "::error::Falta a variável $nome."
      exit 1
    fi
  done
}

exigir DB_URL BACKUP_AGE_RECIPIENT R2_ACCOUNT_ID R2_BUCKET AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY

umask 077
trabalho="$(mktemp -d)"
trap 'rm -rf "$trabalho"' EXIT
mkdir "$trabalho/dump"
cd "$trabalho"

calado() {
  local etapa="$1"
  shift
  echo "$etapa"
  if ! "$@" >>saida.log 2>&1; then
    echo "::error::Falhou: $etapa. A saída fica fora do log, que é público. Para ver o erro, rode o comando em um computador de confiança."
    exit 1
  fi
}

calado "Dump dos papéis" supabase db dump --db-url "$DB_URL" -f dump/roles.sql --role-only
calado "Dump da estrutura" supabase db dump --db-url "$DB_URL" -f dump/schema.sql
# Sessões e tokens de login ficam de fora: depois de restaurar, basta entrar de novo.
calado "Dump dos dados" supabase db dump --db-url "$DB_URL" -f dump/data.sql --use-copy --data-only \
  -x auth.sessions -x auth.refresh_tokens -x auth.mfa_amr_claims -x auth.one_time_tokens \
  -x auth.flow_state -x auth.audit_log_entries \
  -x storage.buckets_vectors -x storage.vector_indexes
# O dump da estrutura não inclui o schema auth, e os gatilhos do app em
# auth.users (criação do perfil) se perderiam.
calado "Gatilhos em auth.users" psql "$DB_URL" -v ON_ERROR_STOP=1 -At -o dump/gatilhos-auth.sql -c \
  "select pg_get_triggerdef(t.oid) || ';' from pg_trigger t join pg_proc p on p.oid = t.tgfoid
   where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal
     and p.pronamespace = 'app'::regnamespace order by t.tgname"

for arquivo in roles.sql schema.sql data.sql gatilhos-auth.sql; do
  if [ ! -s "dump/$arquivo" ]; then
    echo "::error::O arquivo $arquivo saiu vazio."
    exit 1
  fi
done

nome="flomo-prod-$(date -u +%Y-%m-%dT%H%M%SZ).tar.gz.age"
echo "Compactando e criptografando"
tar -cz dump | age -r "$BACKUP_AGE_RECIPIENT" -o "$nome"
rm -rf dump

export AWS_DEFAULT_REGION=auto
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
r2=(aws s3api --endpoint-url "https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com")

echo "Enviando ao R2"
"${r2[@]}" put-object --bucket "$R2_BUCKET" --key "$nome" --body "$nome" >/dev/null
enviado="$("${r2[@]}" head-object --bucket "$R2_BUCKET" --key "$nome" --query ContentLength --output text)"
if [ "$enviado" != "$(stat -c %s "$nome")" ]; then
  echo "::error::O arquivo no R2 não tem o mesmo tamanho do arquivo enviado."
  exit 1
fi
echo "Backup guardado: $nome ($((enviado / 1024)) KB)"

# Depois do envio, para o aviso não impedir o backup. A falha do job gera e-mail.
limite_mb=500
bytes="$(psql "$DB_URL" -At -c 'select pg_database_size(current_database())' 2>>saida.log)"
echo "Banco: $((bytes / 1024 / 1024)) MB de $limite_mb MB"
if [ "$bytes" -ge $((limite_mb * 1024 * 1024 * 70 / 100)) ]; then
  echo "::error::O banco passou de 70% do limite do plano Free. Ver docs/deploy.md, parte J."
  exit 1
fi
