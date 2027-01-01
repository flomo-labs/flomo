import Link from "next/link";
import type { ReactNode } from "react";
import { Poster } from "@/components/catalog/poster";
import { cn } from "@/lib/utils";
import { cardVariants } from "@/components/ui/card";

const POSTER_WIDTH = {
  md: "w-16 sm:w-20",
  sm: "w-12",
} as const;

// Linha de título: pôster à esquerda, conteúdo no meio e, se houver, uma ação
// à direita. Com `href`, a linha inteira é o link; sem ele, o link (se existir)
// fica dentro do `children`, o que permite ter um botão ao lado sem aninhar
// interativos.
export function PosterRow({
  href,
  posterHref,
  posterPath,
  posterAlt,
  size = "md",
  centered = false,
  plain = false,
  trailing,
  children,
}: {
  href?: string;
  // Link só no pôster (sem `href` da linha): leva à página do título e fica
  // por cima de um alvo esticado do cartão (`z-10`).
  posterHref?: string;
  posterPath: string | null;
  posterAlt: string;
  size?: keyof typeof POSTER_WIDTH;
  centered?: boolean;
  // Linha de um `PosterRowGroup`: sem cartão próprio.
  plain?: boolean;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  const className = cn(
    plain
      ? [
          "flex gap-3 p-3",
          href &&
            "transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none focus-visible:ring-inset",
        ]
      : [cardVariants({ interactive: Boolean(href) }), "flex gap-4"],
    centered && "items-center",
  );
  const content = (
    <>
      {posterHref ? (
        <Link
          href={posterHref}
          prefetch={false}
          data-title-link
          className={cn("relative z-10 shrink-0", POSTER_WIDTH[size])}
        >
          <Poster path={posterPath} size="w185" alt={posterAlt} />
        </Link>
      ) : (
        <Poster
          path={posterPath}
          size="w185"
          alt={posterAlt}
          className={cn("shrink-0", POSTER_WIDTH[size])}
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">{children}</div>
      {trailing}
    </>
  );
  return href ? (
    <Link href={href} prefetch={false} className={className}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}
