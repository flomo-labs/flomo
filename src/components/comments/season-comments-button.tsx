"use client";

import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { useCommentsPanel } from "./comments-panel-context";

// Balão no cabeçalho da temporada, com a quantidade: abre o painel nela. Tem o
// mesmo contorno e a mesma altura do "Marcar" ao lado.
export function SeasonCommentsButton({
  seasonId,
  count,
  ariaLabel,
}: {
  seasonId: string;
  count: number;
  ariaLabel: string;
}) {
  const panel = useCommentsPanel();
  return (
    <Button
      type="button"
      variant="outline"
      className="h-auto min-h-control-sm gap-1.5 px-3 py-1.5 pointer-coarse:h-auto pointer-coarse:min-h-touch"
      aria-label={ariaLabel}
      onClick={() => panel.open({ seasonId })}
    >
      <Icon name="chatbubble" />
      <span className="tabular-nums">{count}</span>
    </Button>
  );
}
