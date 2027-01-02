"use client";

import { ScrollHintRow } from "@/components/scroll-hint-row";
import type { LibraryStatus } from "@/domain/library/values";
import { cn } from "@/lib/utils";

// Situações da Biblioteca em pílulas com contagem (#1226): uma linha que
// desliza no celular. A escolhida fica clara, como na prancha.
export function StatusPills({
  value,
  options,
  ariaLabel,
  onChange,
}: {
  value?: LibraryStatus;
  options: { status: LibraryStatus; label: string; count: number }[];
  ariaLabel: string;
  onChange: (status: LibraryStatus) => void;
}) {
  return (
    <ScrollHintRow>
      <div role="group" aria-label={ariaLabel} className="flex w-max gap-2">
        {options.map((o) => (
          <button
            key={o.status}
            type="button"
            aria-pressed={value === o.status}
            // A faixa leva a escolhida para a vista ao abrir.
            aria-current={value === o.status ? "true" : undefined}
            onClick={() => onChange(o.status)}
            className={cn(
              "h-control-lg shrink-0 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset pointer-coarse:h-touch",
              value === o.status
                ? "bg-foreground text-background"
                : "bg-field-fill hover:bg-muted",
            )}
          >
            {o.label} <span className="tabular-nums">{o.count}</span>
          </button>
        ))}
      </div>
    </ScrollHintRow>
  );
}
