import Link from "next/link";
import type { ReactNode } from "react";
import { Poster } from "@/components/catalog/poster";

// Cartão de pôster para grades: pôster, título em até duas linhas, o ano (se
// houver) e, se houver, um complemento (progresso, situação) embaixo.
export function PosterCard({
  href,
  posterPath,
  posterAlt,
  title,
  year,
  overlay,
  hint,
  children,
}: {
  href: string;
  posterPath: string | null;
  posterAlt: string;
  title: string;
  // Ano de lançamento (AAAA), abaixo do título.
  year?: string | null;
  // Camada sobre o pôster (ex.: fotos de amigos no canto).
  overlay?: ReactNode;
  // Dica ao passar o mouse (tooltip nativo), ex.: "17 de 18 episódios".
  hint?: string;
  children?: ReactNode;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      title={hint}
      className="group flex min-w-0 flex-col gap-1.5"
    >
      <div className="relative">
        <Poster
          path={posterPath}
          size="w342"
          alt={posterAlt}
          className="transition-opacity group-hover:opacity-80"
        />
        {overlay}
      </div>
      <span className="line-clamp-2 text-sm break-words leading-tight font-medium">
        {title}
      </span>
      {year ? (
        <span className="-mt-1 text-xs leading-tight text-muted-foreground">
          {year}
        </span>
      ) : null}
      {children}
    </Link>
  );
}
