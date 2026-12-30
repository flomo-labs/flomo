"use client";

import { useLayoutEffect, useRef } from "react";

const DURATION = 320;
const EASING = "cubic-bezier(0.4, 0, 0.2, 1)";

// Anima a mudança de tamanho de um diálogo: a largura no conteúdo (`ref`) e a
// altura no popup. Chamar `capture()` logo antes de mudar o estado que altera
// o tamanho. Durante a animação o popup leva `data-resizing`, para o corpo não
// mostrar barra de rolagem. Sem animação com `prefers-reduced-motion`.
export function useResizeAnimation() {
  const ref = useRef<HTMLDivElement>(null);
  const from = useRef<{ width: number; height: number } | null>(null);
  const running = useRef<Animation[]>([]);

  const popup = () =>
    ref.current?.closest<HTMLElement>('[data-slot="dialog-content"]');

  function capture() {
    const dialog = popup();
    if (!dialog || !ref.current) return;
    from.current = {
      width: ref.current.offsetWidth,
      height: dialog.offsetHeight,
    };
  }

  useLayoutEffect(() => {
    const start = from.current;
    from.current = null;
    const content = ref.current;
    const dialog = popup();
    if (!start || !content || !dialog || !content.animate) return;
    running.current.forEach((animation) => animation.cancel());
    delete dialog.dataset.resizing;
    const width = content.offsetWidth;
    const height = dialog.offsetHeight;
    if (start.width === width && start.height === height) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const options = { duration: DURATION, easing: EASING };
    running.current = [
      content.animate(
        [{ width: `${start.width}px` }, { width: `${width}px` }],
        options,
      ),
      dialog.animate(
        [{ height: `${start.height}px` }, { height: `${height}px` }],
        options,
      ),
    ];
    dialog.dataset.resizing = "";
    running.current[1].onfinish = () => delete dialog.dataset.resizing;
  });

  return { ref, capture };
}
