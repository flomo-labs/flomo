"use client";

import { Icon } from "@/components/icon";
import { cn } from "@/lib/utils";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

// Faixa que rola para o lado no celular: leva o item marcado com `aria-current`
// para a vista ao montar e mostra um degradê com seta em cada borda que ainda
// tem conteúdo escondido (a da esquerda só depois de deslizar; cada uma some
// ao chegar na ponta). No desktop não rola.
export function ScrollHintRow({
  children,
  as: Tag = "div",
  ariaLabel,
  bleed = false,
}: {
  children: ReactNode;
  as?: "div" | "nav";
  ariaLabel?: string;
  // Folga vertical no celular para a sombra dos cartões não ser cortada pelo
  // `overflow` da rolagem (a margem negativa mantém o espaçamento da página).
  bleed?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const [hasMore, setHasMore] = useState(false);
  const [hasLess, setHasLess] = useState(false);

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setHasMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    setHasLess(el.scrollLeft > 1);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const active = el.querySelector<HTMLElement>("[aria-current]");
    if (active && el.scrollWidth > el.clientWidth) {
      el.scrollLeft =
        active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2;
    }
    update();
    // O conteúdo pode crescer depois de montar (ex.: o filtro do Descobrir
    // ganha Novelas e Animes ao trocar de serviço): mede de novo quando a
    // faixa ou o conteúdo mudam de tamanho, não só no `resize` da janela.
    // Filhos e netos: no filtro, o filho é o contêiner do Tabs (largura da
    // faixa) e quem cresce é a lista de opções, um nível abaixo.
    // `border-box`: conta também padding e borda, não só o conteúdo.
    const observer = new ResizeObserver(update);
    const watch = (node: Element) =>
      observer.observe(node, { box: "border-box" });
    watch(el);
    for (const child of el.children) {
      watch(child);
      for (const grandchild of child.children) watch(grandchild);
    }
    return () => observer.disconnect();
  }, [update]);

  return (
    <div className="relative -mx-4 md:mx-0">
      <Tag
        ref={ref as React.RefObject<HTMLDivElement>}
        aria-label={ariaLabel}
        onScroll={update}
        className={cn(
          // Sem barra de rolagem: as setas já avisam que há mais.
          "overflow-x-auto px-4 [scrollbar-width:none] md:overflow-visible md:px-0",
          bleed && "-my-5 py-5 md:my-0 md:py-0",
        )}
      >
        {children}
      </Tag>
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 z-20 flex w-24 items-center justify-start bg-gradient-to-r from-background from-35% to-transparent pl-2 text-muted-foreground transition-opacity md:hidden",
          hasLess ? "opacity-100" : "opacity-0",
        )}
      >
        <Icon name="chevronBack" className="size-5" />
      </div>
      <div
        aria-hidden
        className={cn(
          // z-20: acima de conteúdo com camada própria (as opções do
          // filtro em pílula têm z-10, por causa do indicador deslizante).
          "pointer-events-none absolute inset-y-0 right-0 z-20 flex w-24 items-center justify-end bg-gradient-to-l from-background from-35% to-transparent pr-2 text-muted-foreground transition-opacity md:hidden",
          hasMore ? "opacity-100" : "opacity-0",
        )}
      >
        <Icon name="chevronForward" className="size-5" />
      </div>
    </div>
  );
}
