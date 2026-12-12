// Contagem de não lidas compartilhada entre o sino e a página `/notificacoes`
// (#826). Fica fora do React, como o painel de atividade, para os dois lerem o
// mesmo valor sem contexto. `null` = ainda sem contagem.
let count: number | null = null;
let lastFetch = 0;
const listeners = new Set<() => void>();

export function subscribeUnread(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export const getUnread = () => count;
export const getServerUnread = () => null;
export const lastUnreadFetch = () => lastFetch;

function emit() {
  listeners.forEach((l) => l());
}

// Valor vindo do servidor (contagem fresca).
export function setUnread(next: number | null) {
  if (next === null) return;
  lastFetch = Date.now();
  count = next;
  emit();
}

// Ajuste local depois de marcar como lida (sem esperar o servidor).
export function adjustUnread(delta: number) {
  if (count === null) return;
  count = Math.max(0, count + delta);
  emit();
}

export function clearUnread() {
  if (count === null) return;
  count = 0;
  emit();
}
