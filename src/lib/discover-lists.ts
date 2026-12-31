import type { DiscoverListId } from "@/contracts/discover-preferences";

// Contas da tela Personalizar do Descobrir (#113).

// Leva o item para a posição `to`, sem sair dos limites.
export function moveList<T>(order: readonly T[], id: T, to: number): T[] {
  const next = order.filter((item) => item !== id);
  next.splice(Math.max(0, Math.min(next.length, to)), 0, id);
  return next;
}

// Aplica a nova ordem das listas que a pessoa vê sobre a ordem completa: as que
// ela não vê (sem a funcionalidade liberada) ficam onde estavam.
export function mergeListOrder(
  full: readonly DiscoverListId[],
  visible: readonly DiscoverListId[],
): DiscoverListId[] {
  const queue = [...visible];
  return full.map((id) => (visible.includes(id) ? queue.shift()! : id));
}
