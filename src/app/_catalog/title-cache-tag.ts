// Etiqueta do título no cache do Next, para quem muda dados dele invalidar.
export function titleCacheTag(titleId: string) {
  return `title:${titleId}`;
}
