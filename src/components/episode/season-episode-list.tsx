import type { ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { ListGroup } from "@/components/ui/list-group";
import { cn } from "@/lib/utils";

export type SeasonEpisodeListItem = {
  id: string;
  episodeNumber: number;
  name: string;
  // "52 min"; nulo sem duração.
  runtime: string | null;
  watched: boolean;
};

// Lista dos episódios da temporada ao lado da tela do episódio, no desktop
// (#561): número, nome, duração e um círculo com check nos vistos; o atual
// vem sobre `bg-surface-raised`. Cada linha é um link, com 44px de toque.
export function SeasonEpisodeList({
  heading,
  items,
  currentId,
  ariaLabel,
  watchedLabel,
  footer,
}: {
  // "Temporada 2 · 5 de 10 vistos", acima da lista.
  heading: string;
  items: SeasonEpisodeListItem[];
  currentId: string;
  ariaLabel: string;
  // Texto lido para quem usa leitor de tela no círculo dos vistos ("Visto").
  watchedLabel: string;
  // Fecha a lista, no mesmo cartão (temporada anterior e próxima).
  footer?: ReactNode;
}) {
  return (
    <nav aria-label={ariaLabel} className="flex flex-col gap-2">
      <h2 className="px-1 text-section-title">{heading}</h2>
      <ListGroup render={<ol />}>
        {items.map((item) => {
          const current = item.id === currentId;
          return (
            <li key={item.id}>
              <Link
                href={`/episodio/${item.id}`}
                prefetch={false}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-touch items-center gap-3 px-4 py-2 transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset",
                  current && "bg-surface-raised",
                )}
              >
                <span className="w-6 shrink-0 text-muted-foreground tabular-nums">
                  {item.episodeNumber}
                </span>
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                {item.runtime ? (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {item.runtime}
                  </span>
                ) : null}
                {/* Só o assistido leva marca: um círculo vazio não dizia o
                    que era. O espaço fica, para a duração não se mover. */}
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full",
                    item.watched && "bg-success text-success-foreground",
                  )}
                >
                  {item.watched ? (
                    <>
                      <Icon name="check" aria-hidden className="size-3.5" />
                      <span className="sr-only">{watchedLabel}</span>
                    </>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
        {footer ? <li className="px-1 empty:hidden">{footer}</li> : null}
      </ListGroup>
    </nav>
  );
}
