import type { ReactNode } from "react";
import { cn } from "cn";
import { EpisodeStillBackdrop } from "@/components/episode/episode-still-backdrop";
import { tmdbImageUrl } from "@/infra/catalog/tmdb/images";

// Moldura do cabeçalho do título e do episódio (#1217). Com imagem, ela vai de
// borda a borda abaixo de `lg` e se dissolve no fundo da página em cima e
// embaixo, sem entrar sob o cabeçalho fixo do app. De `lg` em diante fica na
// coluna, com cantos de cartão. Sem imagem, um cartão com o degradê do acento.
// Voltar e menu ficam sobre a imagem; o conteúdo encosta embaixo.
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
  return (
    <div
      className={cn(
        "relative flex min-h-64 items-end overflow-hidden px-4 pt-16 pb-2 lg:rounded-card lg:p-6",
        hasBackdrop
          ? "-mx-4 md:-mx-8 lg:mx-0"
          : "rounded-card bg-linear-to-br from-rank-from/12 to-rank-to/12 pb-4",
        className,
      )}
    >
      <EpisodeStillBackdrop path={backdropPath} wide={wide} veil="page" />
      <div className="absolute top-3 left-4 z-10 lg:left-3">{topLeft}</div>
      {topRight ? (
        <div className="absolute top-3 right-4 z-10 lg:right-3">{topRight}</div>
      ) : null}
      {children}
    </div>
  );
}
