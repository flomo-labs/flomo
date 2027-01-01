import type { ReactNode } from "react";
import { cn } from "cn";
import { EpisodeStillBackdrop } from "@/components/episode/episode-still-backdrop";
import { tmdbImageUrl } from "@/infra/catalog/tmdb/images";

// Moldura do cabeçalho do título e do episódio (#1217). Abaixo de `lg`, a
// imagem vai de borda a borda e, quando o cabeçalho abre a página, sobe até o
// topo, por baixo das pílulas do app (que ficam por cima). Dissolve no fundo da
// página embaixo. De `lg` em diante fica na coluna, com cantos de cartão. Sem
// imagem, um cartão com o degradê do acento. Voltar e menu ficam sobre a
// imagem; o conteúdo encosta embaixo.
export function HeroFrame({
  backdropPath,
  wide = false,
  topLeft,
  topRight,
  className,
  children,
}: {
  backdropPath: string | null;
  // Imagem em w1280 no desktop: só para quadro de filme ou série.
  wide?: boolean;
  topLeft: ReactNode;
  topRight?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const hasBackdrop = tmdbImageUrl(backdropPath, "w780") !== null;
  // Posição dos botões: abaixo das pílulas quando a imagem sobe até o topo.
  const top = cn(
    "absolute top-3 z-10 lg:top-3",
    hasBackdrop &&
      "[main>*:first-child_&]:top-23 lg:[main>*:first-child_&]:top-3",
  );
  return (
    <div
      className={cn(
        "relative flex items-end px-4 pt-16 pb-1 lg:rounded-card lg:p-6",
        hasBackdrop
          ? "-mx-4 min-h-82 md:-mx-8 lg:mx-0 [main>*:first-child_&]:-mt-20.5 md:[main>*:first-child_&]:-mt-24.5 lg:[main>*:first-child_&]:mt-0"
          : "min-h-64 rounded-card bg-linear-to-br from-rank-from/12 to-rank-to/12 pb-4",
        className,
      )}
    >
      <EpisodeStillBackdrop path={backdropPath} wide={wide} veil="page" />
      <div className={cn(top, "left-4 lg:left-3")}>{topLeft}</div>
      {topRight ? (
        <div className={cn(top, "right-4 lg:right-3")}>{topRight}</div>
      ) : null}
      {children}
    </div>
  );
}
