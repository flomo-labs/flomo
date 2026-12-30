// Morph da pílula do cabeçalho na barra de busca (#604), com a técnica FLIP: o
// campo já está no lugar final e a animação parte do retângulo da pílula. É o
// mesmo elemento focado no toque, e só `transform`, `clip-path` e `opacity`
// mudam.

export type Box = {
  left: number;
  top: number;
  width: number;
  height: number;
};

const OPEN_MS = 450;
const CLOSE_MS = 300;
const EASING = "cubic-bezier(0.32, 0.72, 0, 1)";
// Os arredores (lista, X) entram depois que a barra já se formou.
const CONTENT_DELAY_MS = 150;
const CONTENT_MS = 200;
// No fim o recorte sobra para fora do campo, para não cortar o anel de foco.
const FIELD_OPEN = {
  transform: "translate(0px, 0px)",
  clipPath: "inset(-8px -8px -8px -8px round 999px)",
};

// Quadro do campo com o tamanho e a posição da pílula.
export function fieldAsPill(pill: Box, field: Box) {
  const dx = pill.left - field.left;
  const dy = pill.top + pill.height / 2 - (field.top + field.height / 2);
  const cut = Math.max(0, field.width - pill.width);
  return {
    transform: `translate(${dx}px, ${dy}px)`,
    clipPath: `inset(0px ${cut}px 0px 0px round 999px)`,
  };
}

// Anima a tela cheia a partir da pílula (`open`) ou de volta para ela
// (`close`). Resolve quando o movimento termina; com "reduzir movimento"
// resolve na hora, sem animar.
export async function searchMorph(
  screen: HTMLElement,
  pill: HTMLElement,
  direction: "open" | "close",
): Promise<void> {
  const part = (slot: string) =>
    screen.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
  const field = part("search-field");
  const backdrop = part("search-backdrop");
  // A camada do combobox tem fundo próprio: fica transparente durante o
  // movimento, para o fundo aparecer aos poucos por trás do campo.
  const layer = field?.parentElement?.parentElement;
  if (!field || !backdrop || !layer || !field.animate) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const open = direction === "open";
  const closed = fieldAsPill(
    pill.getBoundingClientRect(),
    field.getBoundingClientRect(),
  );
  const timing: KeyframeAnimationOptions = {
    duration: open ? OPEN_MS : CLOSE_MS,
    easing: EASING,
    fill: open ? "backwards" : "forwards",
  };
  const fade = (from: number, to: number) => [
    { opacity: from },
    { opacity: to },
  ];

  layer.style.backgroundColor = "transparent";
  const movement = field.animate(
    open ? [closed, FIELD_OPEN] : [FIELD_OPEN, closed],
    timing,
  );
  backdrop.animate(open ? fade(0, 1) : fade(1, 0), timing);
  for (const slot of ["search-close", "search-results"]) {
    part(slot)?.animate(
      open ? fade(0, 1) : fade(1, 0),
      open
        ? { duration: CONTENT_MS, delay: CONTENT_DELAY_MS, fill: "backwards" }
        : { duration: CONTENT_MS / 2, fill: "forwards" },
    );
  }
  // O conteúdo da pílula (lupa, foto) sai de cena logo no começo e volta só no
  // fim: o fundo do campo é translúcido e o mostraria por trás do texto. Nada
  // fica preso nela depois da animação.
  pill.animate(
    open
      ? [{ opacity: 1 }, { opacity: 0, offset: 0.2 }, { opacity: 0 }]
      : [{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }],
    { duration: open ? OPEN_MS : CLOSE_MS },
  );
  // `finished` rejeita quando a tela sai do documento no meio do movimento.
  await movement.finished.catch(() => {});
  if (open) layer.style.backgroundColor = "";
}
