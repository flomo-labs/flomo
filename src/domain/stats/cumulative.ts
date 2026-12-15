// Soma corrida dos baldes do detalhe, na ordem da janela: cada ponto é tudo o
// que foi visto desde o início da janela até aquele balde (inclusive).
export function cumulativeTotals(
  buckets: readonly { app: number; imported: number }[],
): number[] {
  let sum = 0;
  return buckets.map((b) => (sum += b.app + b.imported));
}
