import Link from "next/link";
import { Icon } from "@/components/icon";

export type SeasonNavLink = { href: string; label: string };

// Temporada anterior e próxima, abaixo da lista de episódios da tela de
// episódio (#561): "‹ Temporada 1" à esquerda e "Temporada 3 ›" à direita.
// Cada link leva ao primeiro episódio da temporada. Alvo de toque de 44px.
export function SeasonNavLinks({
  previous,
  next,
  ariaLabel,
}: {
  previous: SeasonNavLink | null;
  next: SeasonNavLink | null;
  ariaLabel: string;
}) {
  if (!previous && !next) return null;
  const link =
    "inline-flex min-h-touch items-center gap-1 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";
  return (
    <nav
      aria-label={ariaLabel}
      className="flex items-center justify-between rounded-card bg-surface px-1 shadow-card"
    >
      {previous ? (
        <Link href={previous.href} className={link}>
          <Icon
            name="chevronForward"
            aria-hidden
            className="size-4 rotate-180"
          />
          {previous.label}
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link href={next.href} className={link}>
          {next.label}
          <Icon name="chevronForward" aria-hidden className="size-4" />
        </Link>
      ) : null}
    </nav>
  );
}
