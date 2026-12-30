"use client";

import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { useCommentsPanel } from "./comments-panel-context";

// Balão no cabeçalho da temporada, com a quantidade: abre o painel nela.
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
      variant="ghost"
      size="sm"
      className="max-sm:px-2"
      aria-label={ariaLabel}
      onClick={() => panel.open({ seasonId })}
    >
      <Icon name="chatbubble" data-icon="inline-start" />
      {count > 0 ? <span className="tabular-nums">{count}</span> : null}
    </Button>
  );
}
