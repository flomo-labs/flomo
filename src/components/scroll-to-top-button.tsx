"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

// Quanto rolar (px) antes de o botão aparecer: mais de uma tela e meia.
const SHOW_AFTER = 900;

// Botão flutuante "voltar ao topo", montado uma vez no layout raiz: vale para
// qualquer tela que fique muito comprida. Só aparece depois de rolar `SHOW_AFTER`;
// fica acima da barra inferior do celular e, no desktop, à esquerda do painel de atividade dos amigos quando ele está aberto (o painel ocupa 24rem à direita). Respeita `prefers-reduced-motion`.
export function ScrollToTopButton({ label }: { label: string }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => setVisible(window.scrollY > SHOW_AFTER);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <IconButton
      type="button"
      tone="translucent"
      size="touch"
      aria-label={label}
      title={label}
      tabIndex={visible ? 0 : -1}
      aria-hidden={visible ? undefined : true}
      onClick={() =>
        window.scrollTo({
          top: 0,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "auto"
            : "smooth",
        })
      }
      className={cn(
        "fixed right-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-nav backdrop-blur transition-opacity duration-base motion-reduce:transition-none md:right-6 md:bottom-6 max-md:[body:has([data-notice-banner])_&]:bottom-[calc(10rem+env(safe-area-inset-bottom))] md:[body[data-side-panel=open]_&]:right-[calc(24rem+1.5rem)]",
        visible ? "opacity-100" : "pointer-events-none opacity-0",
      )}
    >
      <Icon name="arrowUp" />
    </IconButton>
  );
}
