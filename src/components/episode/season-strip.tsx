import Link from "next/link";
import { cn } from "@/lib/utils";
import { ScrollHintRow } from "@/components/scroll-hint-row";

export type SeasonStripItem = {
  id: string;
  episodeNumber: number;
  // Nome acessível do link ("Episódio 3: Nome").
  label: string;
};

// Faixa dos episódios da temporada na tela de episódio (#561): um link por
// episódio, o atual destacado e marcado com `aria-current`. Rola para o lado
// no celular e leva o atual para a vista (`ScrollHintRow`).
export function SeasonStrip({
  items,
  currentId,
  ariaLabel,
}: {
  items: SeasonStripItem[];
  currentId: string;
  ariaLabel: string;
}) {
  return (
    <ScrollHintRow as="nav" ariaLabel={ariaLabel}>
      <ol className="flex gap-2">
        {items.map((item) => {
          const current = item.id === currentId;
          return (
            <li key={item.id} className="shrink-0">
              <Link
                href={`/episodio/${item.id}`}
                aria-label={item.label}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex size-touch min-w-touch items-center justify-center rounded-full text-sm font-semibold tabular-nums transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                  current
                    ? "bg-primary text-primary-foreground"
                    : "bg-surface-raised text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                )}
              >
                {item.episodeNumber}
              </Link>
            </li>
          );
        })}
      </ol>
    </ScrollHintRow>
  );
}
