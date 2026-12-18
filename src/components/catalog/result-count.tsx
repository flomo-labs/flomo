"use client";

import { cn } from "@/lib/utils";

export type ResultCountLabels = {
  // "{count} títulos" e "1 título".
  other: string;
  one: string;
};

const NUMBER = new Intl.NumberFormat("pt-BR");

// Total de resultados ao lado do botão Filtros ("1.248 títulos"), em região
// `aria-live` educada para o leitor de tela anunciar a mudança (#896).
export function ResultCount({
  count,
  labels,
  className,
}: {
  count: number | null;
  labels: ResultCountLabels;
  className?: string;
}) {
  // Sem total (prateleiras, sem grade, ou ainda a caminho) não desenha texto:
  // a região fica vazia, só para o leitor de tela anunciar quando o total vier.
  const text =
    count === null
      ? ""
      : (count === 1 ? labels.one : labels.other).replace(
          "{count}",
          NUMBER.format(count),
        );
  return (
    <p
      aria-live="polite"
      className={cn("text-sm text-muted-foreground tabular-nums", className)}
    >
      {text}
    </p>
  );
}
