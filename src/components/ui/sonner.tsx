"use client";

import { type CSSProperties, useSyncExternalStore } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";
import { Icon } from "@/components/icon";

// Avisos rápidos (toast) do Sonner, no visual do app: pílula neutra, como um
// menu; o ícone diz se deu certo (`check` verde) ou errado, e a ação é um texto
// na cor de destaque. No desktop fica no canto inferior direito; no celular, no
// alto, logo abaixo do cabeçalho (h-16), porque embaixo ficaria sobre a barra de
// navegação. O Sonner anuncia o texto ao leitor de tela e respeita
// `prefers-reduced-motion`. As cores vêm dos tokens, então seguem o tema.
const BELOW_HEADER = "4.5rem";
// Mesmo corte celular/desktop do app (`md`, 48rem).
const DESKTOP = "(min-width: 48rem)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

// No servidor não há aviso nenhum: começa como celular, e a posição certa
// vale antes do primeiro aviso aparecer.
function useIsDesktop() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

function Toaster(props: ToasterProps) {
  const desktop = useIsDesktop();
  return (
    <Sonner
      position={desktop ? "bottom-right" : "top-right"}
      offset={
        desktop
          ? { bottom: "1.5rem", right: "1.5rem" }
          : { top: BELOW_HEADER, right: "1rem" }
      }
      mobileOffset={{ top: BELOW_HEADER, right: "1rem", left: "1rem" }}
      icons={{
        success: (
          <Icon name="check" filled className="size-5 text-success-text" />
        ),
        error: <Icon name="alertCircle" className="size-5 text-destructive" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius-sheet)",
        } as CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "font-sans text-sm shadow-elevation-2",
          // "Desfazer" e afins: texto na cor de destaque, sem fundo, no lugar
          // do botão escuro padrão do Sonner.
          actionButton:
            "min-h-control! pointer-coarse:min-h-touch! rounded-full! bg-transparent! px-2! font-semibold! text-accent-text! hover:bg-foreground/10!",
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
