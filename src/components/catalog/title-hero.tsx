import type { ReactNode } from "react";
import { HeroFrame } from "@/components/catalog/hero-frame";
import { Poster } from "@/components/catalog/poster";
import { Badge } from "@/components/ui/badge";

// Cabeçalho da tela do título (#928, #1217): quadro ao fundo (`HeroFrame`),
// pôster à esquerda e, ao lado, título, título original, fatos e gêneros. Os
// botões de voltar e de menu entram por `topLeft` e `topRight`, sobre a
// imagem. Só esta tela usa.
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
}) {
  return (
    <HeroFrame
      backdropPath={backdropPath}
      wide
      topLeft={topLeft}
      topRight={topRight}
      className="lg:min-h-[22rem]"
    >
      <header className="relative flex w-full items-end gap-3.5 lg:gap-6">
        <Poster
          path={posterPath}
          size="w342"
          priority
          alt={posterAlt}
          className="w-[90px] shrink-0 shadow-elevation-1 lg:w-[170px]"
        />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5 lg:gap-2">
          <h1 className="text-page-title w-full break-words">{title}</h1>
          {originalTitleLabel ? (
            <p className="w-full text-sm text-muted-foreground italic break-words">
              {originalTitleLabel}
            </p>
          ) : null}
          <p className="text-sm text-muted-foreground">{facts}</p>
          {category || genres.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {category ? (
                <li>
                  <Badge>{category}</Badge>
                </li>
              ) : null}
              {genres.map((genre) => (
                <li key={genre} className="max-w-full">
                  <Badge variant="secondary" className="max-w-full truncate">
                    {genre}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </header>
    </HeroFrame>
  );
}
