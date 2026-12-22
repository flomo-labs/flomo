#!/bin/bash
# Stop hook: ao fim de cada turno em sessão remota, roda as checagens rápidas.
# Falhou: exit 2 devolve o erro ao Claude, que volta a corrigir. Passou ou não há
# mudança: exit 0. Dá até 3 tentativas por sessão, para uma checagem que nunca passa
# não prender a sessão. Mesmo assim, rode scripts/check.sh completo antes do PR.
# Só em sessão remota, porque hooks rodam fora do sandbox e no PC o teste alcançaria tudo.
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" || exit 2

entrada="$(cat)"
sessao="$(printf '%s' "$entrada" | sed -n 's/.*"session_id"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -n1)"
contador="${TMPDIR:-/tmp}/flomo-stop-${sessao:-sem-id}"

# Turno só de conversa: nada mudou em relação à main e não há arquivo novo.
if git diff --quiet origin/main -- 2>/dev/null && [ -z "$(git status --porcelain)" ]; then
  rm -f "$contador"
  exit 0
fi

tentativas=$(( $(cat "$contador" 2>/dev/null || echo 0) + 1 ))
if [ "$tentativas" -gt 3 ]; then
  echo "Checagens ainda falham depois de 3 tentativas. Pare e relate o que falha." >&2
  exit 0
fi

saida="$(bash scripts/check.sh --rapido 2>&1)" && { rm -f "$contador"; exit 0; }

echo "$tentativas" > "$contador"
# Só o fim da saída (erros e resumo), para não gastar contexto com o log inteiro.
printf '%s\n' "$saida" | tail -n 60 >&2
echo "Checks failed (tentativa $tentativas de 3). Corrija o que aparece em FALHOU no resumo acima." >&2
exit 2
