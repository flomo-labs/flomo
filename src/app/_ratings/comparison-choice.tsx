"use client";

import { Poster } from "@/components/catalog/poster";

// Um lado da comparação: o pôster inteiro é o botão de escolha.
export function ComparisonChoice({
  name,
  detail,
  posterPath,
  disabled,
  onChoose,
}: {
  name: string;
  // Ex.: "T1 · E2", nos episódios.
  detail: string | null;
  posterPath: string | null;
  disabled: boolean;
  onChoose: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onChoose}
      className="flex min-w-0 flex-col items-center gap-2 rounded-poster p-1 text-center transition-colors duration-fast outline-none hover:bg-foreground/6 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
    >
      <Poster path={posterPath} size="w342" alt="" className="w-full" />
      <span className="line-clamp-2 text-card-title">{name}</span>
      {detail ? (
        <span className="text-xs text-muted-foreground">{detail}</span>
      ) : null}
    </button>
  );
}
