import type { ReactNode } from "react";
import { EpisodeStillBackdrop } from "@/components/episode/episode-still-backdrop";
import { Poster } from "@/components/catalog/poster";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { tmdbImageUrl } from "@/infra/catalog/tmdb/images";

// Cabeçalho da tela do título (#928): imagem de fundo com véu (a mesma da tela
// do episódio), pôster grande, título, título original, fatos e gêneros. Os
// botões de voltar e de menu entram por `topLeft` e `topRight`, sobre a
// imagem. Sem imagem, o `Card` `highlight` mostra o degradê. Só esta tela usa.
export function TitleHero({
  title,
  originalTitleLabel,
  facts,
  genres,
  posterPath,
  posterAlt,
  backdropPath,
  topLeft,
  topRight,
}: {
  title: string;
  // Já traduzido ("Título original: X"); ausente quando igual ao título.
  originalTitleLabel?: string;
  facts: string;
  genres: string[];
  posterPath: string | null;
  posterAlt: string;
  backdropPath: string | null;
  topLeft: ReactNode;
  topRight?: ReactNode;
}) {
  const hasBackdrop = tmdbImageUrl(backdropPath, "w780") !== null;
  return (
    <Card
      variant={hasBackdrop ? "default" : "highlight"}
      padding="lg"
      className="relative overflow-hidden"
    >
      <EpisodeStillBackdrop path={backdropPath} />
      <div className="absolute top-3 left-3 z-10">{topLeft}</div>
      {topRight ? (
        <div className="absolute top-3 right-3 z-10">{topRight}</div>
      ) : null}
      <header className="relative flex items-end gap-4 pt-12 sm:gap-6 lg:pt-20">
        <Poster
          path={posterPath}
          size="w342"
          priority
          alt={posterAlt}
          className="w-[130px] shrink-0 shadow-elevation-1 lg:w-[170px]"
        />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          <h1 className="text-page-title w-full break-words">{title}</h1>
          {originalTitleLabel ? (
            <p className="text-sm text-muted-foreground italic break-words">
              {originalTitleLabel}
            </p>
          ) : null}
          <p className="text-sm text-muted-foreground">{facts}</p>
          {genres.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {genres.map((genre) => (
                <li key={genre}>
                  <Badge variant="secondary" className="max-w-full truncate">
                    {genre}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </header>
    </Card>
  );
}
