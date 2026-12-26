import { clamp, mix, seg, soft } from "../math";
import { show, type Kit, type Scene } from "./scene";

// Os créditos do elenco sobem na tela escura e param no nome mais votado. A
// íris do cinema mudo abre em volta do retrato. Tudo chapado, sem WebGL: o
// elenco é texto da página (`data-credits`, com um `data-name` por linha).

export type CharacterData = {
  // Linha do personagem do ano nos créditos.
  winner: number;
};

// Altura de cada linha e centro do retrato, em pontos do design.
const LINE = 48;
const CENTER = 236;

export function characterScene(kit: Kit, { winner }: CharacterData): Scene {
  const credits = kit.root.querySelector<HTMLElement>("[data-credits]");
  const names = [...kit.root.querySelectorAll<HTMLElement>("[data-name]")];
  const crawl = names[0]?.parentElement;
  return {
    seconds: 5.2,
    draw(t) {
      if (!credits || !crawl) return;
      const { half, unit } = kit.view;
      const roll = seg(t, 0, 3, (x) => 1 - (1 - x) ** 2.1);
      const y = half - 20 - mix(-2.5, winner, roll) * LINE;
      crawl.style.transform = `translateY(${y * unit}px)`;
      const dim = seg(t, 2.5, 3.1, (x) => x);
      names.forEach((name, i) => {
        name.style.opacity = String(i === winner ? 1 : 1 - 0.8 * dim);
      });
      // Abre um pouco, espera, e abre de vez.
      const open = seg(t, 3.25, 4.9, (x) =>
        x < 0.42
          ? 0.17 * soft(x / 0.42)
          : 0.17 + 0.83 * ((x - 0.42) / 0.58) ** 2.2,
      );
      const r = (300 + half) * open * unit;
      const [w, h] = [360 * unit, half * 2 * unit];
      const cy = (half - 320 + CENTER) * unit;
      show(credits, open < 1);
      credits.style.clipPath =
        r < 0.5
          ? "none"
          : `path(evenodd, "M0 0H${w}V${h}H0Z M${w / 2 - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z")`;
      // O cabeçalho troca de cor quando a íris chega nele.
      kit.tint(r < clamp(cy - 40 * unit, 0, 225 * unit));
    },
  };
}
