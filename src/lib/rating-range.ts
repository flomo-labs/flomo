import type { DiscoverRatingValue } from "@/contracts/catalog";

// Textos curtos da faixa de nota do Descobrir (#437), em estrelas de 0 a 5.

export function formatStars(value: string | number): string {
  return String(value).replace(".", ",");
}

// Faixa sem a estrela, para chips: "3+" (sem máximo), "3–4,5", "0–3" (sem
// mínimo) e "3" (mínimo igual ao máximo).
export function ratingRangeShort(
  min: DiscoverRatingValue | undefined,
  max: DiscoverRatingValue | undefined,
): string {
  if (max === undefined) return `${formatStars(min ?? 0)}+`;
  if (min === max) return formatStars(max);
  return `${formatStars(min ?? 0)}–${formatStars(max)}`;
}
