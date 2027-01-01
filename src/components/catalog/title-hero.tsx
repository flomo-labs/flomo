import type { ReactNode } from "react";
import { HeroFrame } from "@/components/catalog/hero-frame";
import { Poster } from "@/components/catalog/poster";

// Cabeçalho da tela do título (#928, #1217): quadro ao fundo (`HeroFrame`),
// pôster à esquerda e, ao lado, o nome, os fatos e as notas. O voltar entra por
// `topLeft`, sobre a imagem. Só esta tela usa.
export function TitleHero({
  title,
  facts,
  posterPath,
  posterAlt,
  backdropPath,
  topLeft,
  ratings,
  children,
}: {
  title: string;
  facts: string;
  posterPath: string | null;
  posterAlt: string;
  backdropPath: string | null;
  topLeft: ReactNode;
  ratings?: ReactNode;
  // Vai dentro da moldura, no fim (a barra de depois de rolar).
  children?: ReactNode;
}) {
  return (
    <HeroFrame
      backdropPath={backdropPath}
      wide
      topLeft={topLeft}
      className="lg:min-h-[22rem]"
    >
      <header className="relative flex w-full items-end gap-3.5 lg:gap-6">
        <Poster
          path={posterPath}
          size="w342"
          priority
          alt={posterAlt}
          className="w-23 shrink-0 shadow-elevation-1 lg:w-[170px]"
        />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1 pb-1 lg:gap-2">
          <h1 className="text-page-title w-full break-words">{title}</h1>
          <p className="text-sm text-muted-foreground">{facts}</p>
          {ratings}
        </div>
      </header>
      {children}
    </HeroFrame>
  );
}
