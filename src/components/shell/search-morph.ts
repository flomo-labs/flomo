// Morph entre a pílula do cabeçalho e a barra de busca (#604).
// - Entrada (FLIP): o campo já está no lugar final e a animação parte do
//   retângulo da pílula. É o mesmo elemento focado no toque.
// - Saída: uma superfície única sai do tamanho e da cor do campo e chega à forma,
//   à borda e à cor da pílula, a lupa do campo vai para o lugar da lupa do
//   cabeçalho e os outros botões surgem dentro dela.
// Só `transform`, `clip-path` e `opacity` mudam.

export type Box = {
  left: number;
  top: number;
  width: number;
  height: number;
};

const OPEN_MS = 450;
const OPEN_EASING = "cubic-bezier(0.32, 0.72, 0, 1)";
// A saída acelera e freia: com a curva da entrada quase todo o caminho passaria
// nos primeiros quadros e a transformação não seria percebida.
const CLOSE_MS = 400;
const CLOSE_EASING = "cubic-bezier(0.45, 0, 0.15, 1)";
// Os arredores (lista, X) entram depois que a barra já se formou.
const CONTENT_DELAY_MS = 150;
const CONTENT_MS = 200;
const CONTENT_OUT_MS = 100;
// O anel de foco surge depois: recortar para fora do campo, para não cortá-lo,
// deixaria a ponta da barra deformada durante o movimento.
const RING_MS = 150;
const FIELD_OPEN = {
  transform: "translate(0px, 0px)",
  clipPath: "inset(0px 0px 0px 0px round 999px)",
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

// Menor retângulo que contém os dois.
export function unionBox(a: Box, b: Box): Box {
  const left = Math.min(a.left, b.left);
  const top = Math.min(a.top, b.top);
  return {
    left,
    top,
    width: Math.max(a.left + a.width, b.left + b.width) - left,
    height: Math.max(a.top + a.height, b.top + b.height) - top,
  };
}

// Recorte em pílula que mostra só `box` dentro de `area`, `shrink` px menor em
// cada lado.
export function pillClip(area: Box, box: Box, shrink = 0) {
  const top = box.top - area.top + shrink;
  const left = box.left - area.left + shrink;
  const right = area.left + area.width - (box.left + box.width) + shrink;
  const bottom = area.top + area.height - (box.top + box.height) + shrink;
  return `inset(${top}px ${right}px ${bottom}px ${left}px round 999px)`;
}

type Parts = {
  field: HTMLElement;
  backdrop: HTMLElement;
  layer: HTMLElement;
  // Lista de sugestões e botão X.
  surroundings: HTMLElement[];
};

// Anima a tela cheia a partir da pílula (`open`) ou de volta para ela
// (`close`). Resolve quando o movimento termina. Com "reduzir movimento"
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

  const surroundings = [part("search-close"), part("search-results")].filter(
    (el) => el !== null,
  );
  const parts = { field, backdrop, layer, surroundings };
  layer.style.backgroundColor = "transparent";
  const movement =
    direction === "open" ? animateOpen(parts, pill) : animateClose(parts, pill);
  // `finished` rejeita quando a tela sai do documento no meio do movimento.
  await movement.finished.catch(() => {});
  if (direction === "open") layer.style.backgroundColor = "";
}

function animateOpen(
  { field, backdrop, surroundings }: Parts,
  pill: HTMLElement,
): Animation {
  const timing: KeyframeAnimationOptions = {
    duration: OPEN_MS,
    easing: OPEN_EASING,
    fill: "backwards",
  };
  const movement = field.animate(
    [
      fieldAsPill(pill.getBoundingClientRect(), field.getBoundingClientRect()),
      FIELD_OPEN,
    ],
    timing,
  );
  backdrop.animate([{ opacity: 0 }, { opacity: 1 }], timing);
  field
    .querySelector("input")
    ?.animate([{ boxShadow: "0 0 0 0 transparent", offset: 0 }], {
      duration: RING_MS,
      delay: OPEN_MS,
      fill: "backwards",
    });
  for (const el of surroundings) {
    el.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: CONTENT_MS,
      delay: CONTENT_DELAY_MS,
      fill: "backwards",
    });
  }
  // Troca sem corte seco: o campo aparece enquanto o conteúdo da pílula (lupa,
  // foto) some. Só o conteúdo: o fundo da pílula fica, para a forma não sumir
  // por um instante. O tempo é linear, porque a curva do movimento
  // concentraria a troca no começo.
  field.animate(
    [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1 }],
    {
      duration: OPEN_MS,
      fill: "backwards",
    },
  );
  for (const child of pill.children) {
    child.animate(
      [{ opacity: 1 }, { opacity: 0, offset: 0.2 }, { opacity: 0 }],
      { duration: OPEN_MS },
    );
  }
  return movement;
}

// Nada é desfeito aqui: a tela cheia sai do documento logo depois.
function animateClose(
  { field, backdrop, surroundings }: Parts,
  pill: HTMLElement,
): Animation {
  const from = field.getBoundingClientRect();
  const to = pill.getBoundingClientRect();
  const move: KeyframeAnimationOptions = {
    duration: CLOSE_MS,
    easing: CLOSE_EASING,
    fill: "forwards",
  };
  const linear: KeyframeAnimationOptions = {
    duration: CLOSE_MS,
    fill: "forwards",
  };

  const { surface, tint, buttons } = buildSurface(from, to, pill, field, move);
  backdrop.after(surface);
  tint.animate([{ opacity: 1 }, { opacity: 0 }], move);
  buttons.animate(
    [
      { opacity: 0 },
      { opacity: 0, offset: 0.35 },
      { opacity: 1, offset: 0.75 },
      { opacity: 1 },
    ],
    linear,
  );

  // Do campo ficam só a lupa e o texto, por cima da superfície.
  field.style.background = "none";
  const icon = field.querySelector<SVGElement>(":scope > svg");
  const target = pill.querySelector<SVGElement>("[data-search-trigger] svg");
  for (const child of field.children) {
    if (child === icon) continue;
    if (child instanceof HTMLInputElement) {
      child.style.transition = "none";
      child.style.background = "none";
      child.style.borderColor = "transparent";
    }
    child.animate(
      [{ opacity: 1 }, { opacity: 0, offset: 0.4 }, { opacity: 0 }],
      linear,
    );
  }
  const closed = fieldAsPill(to, from);
  const movement = field.animate([FIELD_OPEN, closed], move);
  if (icon && target) {
    const a = icon.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    // O campo já leva a lupa pela distância entre as bordas. Falta o resto.
    const x = dx - (to.left - from.left);
    const y = dy - (to.top + to.height / 2 - (from.top + from.height / 2));
    icon.animate(
      [
        { transform: "translate(0px, 0px) scale(1)" },
        { transform: `translate(${x}px, ${y}px) scale(${b.width / a.width})` },
      ],
      move,
    );
  }

  backdrop.animate([{ opacity: 1 }, { opacity: 0 }], move);
  for (const el of surroundings) {
    el.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: CONTENT_OUT_MS,
      fill: "forwards",
    });
  }
  // A pílula de verdade não aparece no destino antes da hora: volta por baixo
  // da superfície já encaixada, que no fim se apaga sobre ela (sombra e
  // transparência entram sem salto). A lupa do campo segue inteira até o fim.
  pill.animate(
    [
      { opacity: 0 },
      { opacity: 0, offset: 0.65 },
      { opacity: 1, offset: 0.85 },
      { opacity: 1 },
    ],
    { duration: CLOSE_MS },
  );
  surface.animate(
    [{ opacity: 1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }],
    linear,
  );
  return movement;
}

// Superfície que vai do campo à pílula: a borda por baixo, o fundo da pílula por
// cima (termina 1px menor, então a borda cresce junto), a cor do campo e uma
// cópia dos botões do cabeçalho, recortados pela mesma forma.
function buildSurface(
  from: DOMRect,
  to: DOMRect,
  pill: HTMLElement,
  field: HTMLElement,
  move: KeyframeAnimationOptions,
) {
  const area = unionBox(from, to);
  const pillStyle = getComputedStyle(pill);
  const input = field.querySelector("input");
  const fieldColor = input ? getComputedStyle(input).backgroundColor : "";
  // As cores são translúcidas: cada camada tem o fundo da tela como base.
  const paint = (...colors: string[]) =>
    [
      ...colors.map((color) => `linear-gradient(${color}, ${color})`),
      "var(--background)",
    ].join(", ");
  const box = (background: string) => {
    const el = document.createElement("div");
    Object.assign(el.style, { position: "absolute", inset: "0", background });
    return el;
  };

  const surface = box("none");
  surface.setAttribute("aria-hidden", "true");
  surface.inert = true;
  Object.assign(surface.style, {
    inset: "auto",
    left: `${area.left}px`,
    top: `${area.top}px`,
    width: `${area.width}px`,
    height: `${area.height}px`,
  });

  const rim = box(paint(pillStyle.borderTopColor, pillStyle.backgroundColor));
  const fill = box(paint(pillStyle.backgroundColor));
  const tint = box(paint(fieldColor || "transparent"));

  const buttons = pill.cloneNode(true) as HTMLElement;
  buttons.classList.remove("nav-glass");
  Object.assign(buttons.style, {
    position: "absolute",
    left: `${to.left - area.left}px`,
    top: `${to.top - area.top}px`,
    width: `${to.width}px`,
    height: `${to.height}px`,
    background: "none",
    borderColor: "transparent",
    boxShadow: "none",
  });
  // A lupa é a do campo, que viaja até o lugar dela.
  const lupa = buttons.querySelector<HTMLElement>("[data-search-trigger]");
  if (lupa) lupa.style.visibility = "hidden";

  fill.append(tint, buttons);
  surface.append(rim, fill);
  rim.animate(
    [{ clipPath: pillClip(area, from) }, { clipPath: pillClip(area, to) }],
    move,
  );
  fill.animate(
    [{ clipPath: pillClip(area, from) }, { clipPath: pillClip(area, to, 1) }],
    move,
  );
  return { surface, tint, buttons };
}
