"use client";

import { useState } from "react";
import { Poster } from "@/components/catalog/poster";
import { cn } from "@/lib/utils";
import { RewatchCard } from "./rewatch-card";

export type RhythmMonth = {
  // "julho", "J" e "62 h".
  name: string;
  initial: string;
  time: string;
  minutes: number;
  best: boolean;
  // Texto completo do mês para o leitor de tela e para a linha do campeão.
  summary: string;
  title: { name: string; posterPath: string | null } | null;
};

// Ritmo do ano: uma barra por mês. Tocar num mês mostra o campeão dele, o
// título com mais tempo.
export function RhythmCard({
  label,
  display,
  hint,
  champion,
  months,
}: {
  label: string;
  display: string;
  hint: string;
  champion: string;
  months: RhythmMonth[];
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(1, ...months.map((m) => m.minutes));
  const month = selected === null ? null : months[selected];
  return (
    <RewatchCard
      tone="cream"
      label={label}
      display={display}
      size="xs"
      className="md:flex-2"
    >
      <div role="group" aria-label={label} className="flex gap-1.5">
        {months.map((m, i) => (
          <button
            key={m.name}
            type="button"
            aria-pressed={selected === i}
            aria-label={m.summary}
            disabled={m.minutes === 0}
            onClick={() => setSelected(selected === i ? null : i)}
            className="flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex h-28 w-full items-end">
              <span
                className={cn(
                  "w-full rounded-t-sm transition-colors",
                  (month ? selected === i : m.best)
                    ? "bg-rewatch-accent"
                    : "bg-rewatch-bar",
                )}
                style={{
                  height: `${Math.max(2, (m.minutes / max) * 100)}%`,
                }}
              />
            </span>
            <span className="text-label-caps tracking-normal">{m.initial}</span>
          </button>
        ))}
      </div>
      <div aria-live="polite" className="flex min-h-12 items-center gap-3">
        {month?.title ? (
          <>
            <Poster
              path={month.title.posterPath}
              size="w92"
              alt=""
              className="w-8 shrink-0 rounded-sm"
            />
            <p className="min-w-0 text-sm">
              <span className="font-medium">
                {champion.replace("{month}", month.name)}
              </span>
              <span className="block truncate font-bold">
                {month.title.name}
              </span>
            </p>
            <span className="ml-auto shrink-0 text-sm font-bold tabular-nums">
              {month.time}
            </span>
          </>
        ) : (
          <p className="text-sm font-medium">{hint}</p>
        )}
      </div>
    </RewatchCard>
  );
}
