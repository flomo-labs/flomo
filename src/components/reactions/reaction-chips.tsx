"use client";

import { REACTIONS, type Reaction } from "@/contracts/reaction";
import { cn } from "@/lib/utils";
import { REACTION_EMOJI } from "./reaction-emojis";

// As 12 reações como botões de alternar (várias ao mesmo tempo, sem limite).
// Só apresenta: quem usa guarda o estado e grava (ver `ReactionsPanel`).
// `counts` mostra quantas pessoas escolheram cada uma, sem identificá-las, só
// depois da primeira reação da pessoa. A ordem é sempre a mesma.
export function ReactionChips({
  selected,
  counts,
  disabled = false,
  labels,
  groupLabel,
  onToggle,
  compact = false,
}: {
  selected: readonly Reaction[];
  counts: Partial<Record<Reaction, number>>;
  disabled?: boolean;
  labels: Record<Reaction, string>;
  groupLabel: string;
  onToggle: (reaction: Reaction) => void;
  // Coluna estreita (folha dos Seguintes): 4 colunas em qualquer largura.
  compact?: boolean;
}) {
  // Sem reação da pessoa neste item não há número em nenhum chip.
  const showCounts = selected.length > 0;
  return (
    <div
      role="group"
      aria-label={groupLabel}
      className={cn(
        "grid gap-1.5",
        compact ? "grid-cols-4" : "grid-cols-3 sm:grid-cols-6",
      )}
    >
      {REACTIONS.map((reaction) => {
        const on = selected.includes(reaction);
        const count = showCounts ? (counts[reaction] ?? 0) : 0;
        return (
          <button
            key={reaction}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onToggle(reaction)}
            className={cn(
              "relative flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-field bg-surface-raised px-0.5 text-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
              on && "bg-background/50 ring-1 ring-accent-text ring-inset",
            )}
          >
            <span aria-hidden className="text-xl leading-none">
              {REACTION_EMOJI[reaction]}
            </span>
            <span className="max-w-full truncate text-caption font-semibold">
              {labels[reaction]}
            </span>
            {count > 0 ? (
              <span className="absolute top-1 right-1.5 text-caption leading-none tabular-nums opacity-80">
                {count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
