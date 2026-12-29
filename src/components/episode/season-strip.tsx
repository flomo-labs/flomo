import Link from "next/link";
import { cn } from "@/lib/utils";

export type SeasonStripItem = {
  id: string;
  // Nome acessível do link ("Episódio 3: Nome").
  label: string;
  watched: boolean;
};

// Faixa de progresso da temporada na tela de episódio (#561): um segmento por
// episódio (visto em `bg-primary`, por ver em cinza), o atual maior e em
// destaque, `aria-current="page"`. Cada segmento é um link para o episódio;
// o link tem 44px de altura (`pointer-coarse`) em volta do traço fino.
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
    <nav aria-label={ariaLabel}>
      <ol className="flex items-center gap-0.5">
        {items.map((item) => {
          const current = item.id === currentId;
          return (
            <li key={item.id} className="min-w-0 flex-1">
              <Link
                href={`/episodio/${item.id}`}
                prefetch={false}
                aria-label={item.label}
                aria-current={current ? "page" : undefined}
                className="group flex h-4 items-center rounded-full pointer-coarse:h-touch focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <span
                  className={cn(
                    "block w-full rounded-full transition-colors",
                    current
                      ? "h-2.5 bg-accent-text ring-4 ring-accent-text/30"
                      : item.watched
                        ? "h-1.5 bg-primary group-hover:bg-primary/80"
                        : "h-1.5 bg-surface-raised group-hover:bg-muted",
                  )}
                />
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
