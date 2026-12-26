import { Icon } from "@/components/icon";
import { FilmHoles } from "../film-holes";
import type { RewatchTone } from "../rewatch-tone";

// Cabeçalho desenhado de um story: progresso, nome e os ícones dos botões, na
// cor do quadro. Ele passa junto com o quadro e o texto fica parado, então a
// cor troca na divisa. Os botões de verdade ficam por cima, uma vez só.
export function StoryChrome({
  tone,
  count,
  title,
  paused,
}: {
  tone: RewatchTone;
  count: number;
  title: string;
  paused: boolean;
}) {
  return (
    <div
      data-chrome=""
      data-rewatch-tone={tone}
      aria-hidden
      className="pointer-events-none invisible absolute inset-0 overflow-hidden text-rewatch-foreground"
    >
      <div
        data-pin=""
        className="absolute inset-x-0 top-0 px-4 pt-[max(calc(var(--spacing)*3),env(safe-area-inset-top))]"
      >
        <div className="flex gap-0.75">
          {Array.from({ length: count }, (_, i) => (
            <span
              key={i}
              className="relative h-0.75 flex-1 overflow-hidden rounded-pill"
            >
              <span className="absolute inset-0 bg-current opacity-30" />
              {/* Começa fora. O motor enche pela propriedade `transform`, então
                  o estado inicial usa a mesma: as classes `translate-*` usam a
                  `translate`, que se somaria à do motor. */}
              <span
                data-bar=""
                className="absolute inset-0 rounded-pill bg-current [transform:translateX(-101%)]"
              />
            </span>
          ))}
        </div>
        <div className="flex h-[max(calc(var(--spacing)*12),2.75rem)] items-center gap-6">
          <span className="mr-auto text-rewatch-display uppercase [--rewatch-fit:100] [--rewatch-size:3.25]">
            {title}
          </span>
          <Icon name={paused ? "play" : "pause"} className="size-5" />
          <Icon name="close" className="size-5" />
        </div>
      </div>
      <FilmHoles
        count={13}
        className="absolute inset-x-4 bottom-[max(calc(var(--spacing)*4),env(safe-area-inset-bottom))]"
      />
    </div>
  );
}
