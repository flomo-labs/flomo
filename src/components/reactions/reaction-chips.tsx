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
}: {
  selected: readonly Reaction[];
  counts: Partial<Record<Reaction, number>>;
  disabled?: boolean;
  labels: Record<Reaction, string>;
  groupLabel: string;
  onToggle: (reaction: Reaction) => void;
}) {
  // Sem reação da pessoa neste item não há número em nenhum chip.
  const showCounts = selected.length > 0;
  return (
    <div
      role="group"
      aria-label={groupLabel}
      className="grid grid-cols-3 gap-2 sm:grid-cols-6"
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
              "flex min-h-control min-w-0 flex-col items-center justify-center gap-0.5 rounded-card bg-surface-raised px-1 py-2 text-caption text-muted-foreground transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60",
              on && "bg-primary/10 text-foreground ring-1 ring-primary",
            )}
          >
            <span aria-hidden className="text-2xl leading-none">
              {REACTION_EMOJI[reaction]}
            </span>
            <span>{labels[reaction]}</span>
            {count > 0 ? (
              <span className="text-caption tabular-nums opacity-80">
                {count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
