"use client";

import { Icon } from "@/components/icon";
import { useCommentsTarget } from "./comments-target-context";

// Balão no cabeçalho da temporada, com a quantidade, ao lado do andamento:
// leva à aba Comentários nela. O alvo de toque é maior que o desenho (44px).
export function SeasonCommentsButton({
  seasonId,
  count,
  ariaLabel,
}: {
  seasonId: string;
  count: number;
  ariaLabel: string;
}) {
  const comments = useCommentsTarget();
  return (
    <button
      type="button"
      className="relative inline-flex items-center gap-1 rounded-field text-xs text-muted-foreground tabular-nums outline-none before:absolute before:-inset-x-2 before:-inset-y-3.5 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      aria-label={ariaLabel}
      onClick={() => comments.open({ seasonId })}
    >
      <Icon name="chatbubble" className="size-3.5" />
      {count}
    </button>
  );
}
