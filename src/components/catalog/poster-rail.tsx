"use client";

import { Icon } from "@/components/icon";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

export type PosterRailLabels = { previous: string; next: string };

// Lista de pôsteres em uma linha (#1225). O pedaço do próximo pôster mostra que
// há mais, no celular e no computador. De `md` para cima, setas em contraste
// passam para os próximos, e a da esquerda só aparece depois de avançar. Dentro de um
// `ShelfSection` aberto (`data-expanded`) vira a grade com a lista inteira.
export function PosterRail({
  labels,
  children,
}: {
  labels: PosterRailLabels;
  // Os `li` da lista.
  children: ReactNode;
}) {
  const ref = useRef<HTMLOListElement>(null);
  const [hasLess, setHasLess] = useState(false);
  const [hasMore, setHasMore] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setHasLess(el.scrollLeft > 1);
    setHasMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    update();
    return () => observer.disconnect();
  }, [update]);

  function page(direction: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    // Uma tela de pôsteres por vez; o `scroll-snap` acerta a borda.
    el.scrollBy({ left: direction * el.clientWidth, behavior: "smooth" });
  }

  // Centrada por `top`, sem `translate`: o toque do `Button` usa `translate` e a
  // seta saltaria de lugar, perdendo o clique. Aqui ela só escurece, parada.
  // Fica dentro da lista para não passar por baixo da aba de atividade.
  const arrow =
    "absolute top-[calc(40%-var(--spacing-touch)/2)] z-1 active:not-aria-[haspopup]:translate-y-0 max-md:hidden group-data-expanded/shelf:hidden";

  return (
    <div className="relative isolate">
      {/* Margem e folga iguais: o número do ranking e o anel de foco não são
          cortados pela rolagem. */}
      <ol
        ref={ref}
        onScroll={update}
        className={cn(
          "-mx-4 -my-1 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-1 [scrollbar-width:none] motion-reduce:scroll-auto",
          "*:w-[calc((100%-2.25rem)/3.3)] *:shrink-0 *:snap-start sm:*:w-[calc((100%-3rem)/4.3)] lg:*:w-[calc((100%-4.5rem)/6.4)]",
          "group-data-expanded/shelf:grid group-data-expanded/shelf:grid-cols-3 group-data-expanded/shelf:overflow-visible group-data-expanded/shelf:*:w-auto sm:group-data-expanded/shelf:grid-cols-4 lg:group-data-expanded/shelf:grid-cols-6",
        )}
      >
        {children}
      </ol>
      {hasLess ? (
        <IconButton
          aria-label={labels.previous}
          tone="contrast"
          size="touch"
          onClick={() => page(-1)}
          className={cn(arrow, "left-1")}
        >
          <Icon name="chevronBack" />
        </IconButton>
      ) : null}
      {hasMore ? (
        <IconButton
          aria-label={labels.next}
          tone="contrast"
          size="touch"
          onClick={() => page(1)}
          className={cn(arrow, "right-1")}
        >
          <Icon name="chevronForward" />
        </IconButton>
      ) : null}
    </div>
  );
}
