import Link from "next/link";
import type { ReactNode } from "react";
import { Poster } from "@/components/catalog/poster";
import { cn } from "@/lib/utils";

// Cartão de pôster para grades: pôster, título em até duas linhas (a altura do
// bloco é sempre a mesma, para as linhas da grade alinharem), o ano (se
// houver) e, se houver, um complemento (progresso, situação) embaixo.
export function PosterCard({
  href,
  posterPath,
  posterAlt,
  title,
  year,
  titleLines = 2,
  overlay,
  action,
  hint,
  children,
}: {
  href: string;
  posterPath: string | null;
  posterAlt: string;
  title: string;
  // Ano de lançamento (AAAA), abaixo do título.
  year?: string | null;
  // 2: até duas linhas, com altura fixa. 1: uma linha com reticências
  // (Biblioteca). "auto": sem altura fixa (Rewatch, visual próprio).
  titleLines?: 1 | 2 | "auto";
  // Camada sobre o pôster (ex.: fotos de amigos no canto).
  overlay?: ReactNode;
  // Botão no canto superior direito do pôster, fora do link.
  action?: ReactNode;
  // Dica ao passar o mouse (tooltip nativo), ex.: "17 de 18 episódios".
  hint?: string;
  children?: ReactNode;
}) {
  const card = (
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
      <div
        className={cn(
          "flex flex-col gap-0.5 text-sm leading-tight",
          titleLines === 2 && (year ? "min-h-[calc(2lh+1rem)]" : "min-h-[2lh]"),
        )}
      >
        <span
          className={cn(
            "font-medium",
            titleLines === 1 ? "truncate" : "line-clamp-2 break-words",
          )}
        >
          {title}
        </span>
        {year ? (
          <span className="text-xs leading-tight text-muted-foreground">
            {year}
          </span>
        ) : null}
      </div>
      {children}
    </Link>
  );
  if (!action) return card;
  // `isolate`: o botão fica sobre o pôster sem passar do cabeçalho fixo.
  return (
    <div className="relative isolate">
      {card}
      {/* O disco fica a 8px da borda: o alvo de toque é maior que ele. */}
      <div className="absolute top-1.5 right-1.5 z-1 pointer-coarse:top-0.5 pointer-coarse:right-0.5">
        {action}
      </div>
    </div>
  );
}
