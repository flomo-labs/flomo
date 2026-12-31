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
  category,
  genres,
  posterPath,
  posterAlt,
  backdropPath,
  topLeft,
  topRight,
  actions,
}: {
  title: string;
  // Já traduzido ("Título original: X"); ausente quando igual ao título.
  originalTitleLabel?: string;
  facts: string;
  // Selo de categoria (Novela, Anime...); ausente em filme e série comuns.
  category?: string;
  genres: string[];
  posterPath: string | null;
  posterAlt: string;
  backdropPath: string | null;
  topLeft: ReactNode;
  topRight?: ReactNode;
  // Ações da tela. No celular ficam logo abaixo do cabeçalho, numa linha. No
  // desktop sobem para o canto inferior direito do cabeçalho, empilhadas.
  actions?: ReactNode;
}) {
  const hasBackdrop = tmdbImageUrl(backdropPath, "w780") !== null;
  return (
    <div className="relative flex flex-col gap-4">
      <Card
        variant={hasBackdrop ? "default" : "highlight"}
        padding="lg"
        className="relative overflow-hidden lg:flex lg:min-h-[22rem] lg:items-end"
      >
        <EpisodeStillBackdrop path={backdropPath} wide />
        <div className="absolute top-3 left-3 z-10">{topLeft}</div>
        {topRight ? (
          <div className="absolute top-3 right-3 z-10">{topRight}</div>
        ) : null}
        <header className="relative flex w-full flex-col items-center gap-3 pt-10 text-center lg:flex-row lg:items-end lg:gap-6 lg:pt-20 lg:pr-[22rem] lg:text-left">
          <Poster
            path={posterPath}
            size="w342"
            priority
            alt={posterAlt}
            className="w-[130px] shrink-0 shadow-elevation-1 lg:w-[170px]"
          />
          <div className="flex min-w-0 flex-1 flex-col items-center gap-2 lg:items-start">
            <h1 className="text-page-title w-full break-words">{title}</h1>
            {originalTitleLabel ? (
              <p className="text-sm text-muted-foreground italic break-words">
                {originalTitleLabel}
              </p>
            ) : null}
            <p className="text-sm text-muted-foreground">{facts}</p>
            {category || genres.length > 0 ? (
              <ul className="flex flex-wrap justify-center gap-2 lg:justify-start">
                {category ? (
                  <li>
                    <Badge>{category}</Badge>
                  </li>
                ) : null}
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
      {actions ? (
        <div className="z-10 flex items-stretch gap-3 empty:hidden lg:absolute lg:right-6 lg:bottom-6 lg:w-80 lg:flex-col [&_button]:lg:w-full">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
