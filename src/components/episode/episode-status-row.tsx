import type { ReactNode } from "react";
import { Icon } from "@/components/icon";

// Linha de estado do episódio (#561): à esquerda "Visto" em verde com a data
// (ou "Ainda não visto"), à direita o controle de marcar/desmarcar/rever, que
// vem pronto de fora (`WatchSlot`). A data já chega formatada.
export function EpisodeStatusRow({
  watched,
  dateLabel,
  statusLabel,
  action,
}: {
  watched: boolean;
  // "Visto em 12/03/2026"; só quando `watched`.
  dateLabel?: string;
  // Texto do estado quando não há data a mostrar ("Visto", "Ainda não visto").
  statusLabel: string;
  action: ReactNode;
}) {
  return (
    <div className="flex min-h-touch items-center justify-between gap-3">
      <p className="flex min-w-0 items-center gap-2 text-sm font-medium">
        {watched ? (
          <>
            <Icon
              name="check"
              aria-hidden
              className="size-4 shrink-0 text-success-text"
            />
            <span className="text-success-text">
              {dateLabel ?? statusLabel}
            </span>
          </>
        ) : (
          <span className="text-muted-foreground">{statusLabel}</span>
        )}
      </p>
      {action}
    </div>
  );
}
