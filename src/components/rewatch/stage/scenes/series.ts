import { clamp, frontCamera, luck, mix, soft, type Vec } from "../math";
import type { Card } from "../renderer";
import { show, type Kit, type Scene } from "./scene";

// Chuva de pôsteres, como cartas caindo pela casa. O ano inteiro passa, e só os
// cinco primeiros param no lugar.

export type SeriesData = {
  // Quantas linhas a lista tem (até 5). A linha `i` usa a camada `i`.
  rows: number;
};

// Uma linha a cada 72 pontos. A lista da página usa a mesma medida.
const FIRST_ROW = 173;
const ROW = 72;
const COVER = 1.95;
const SETTLE = [3, 1, 4, 2, 0];

// Cada um tem hora de cair, distância, balanço e giro próprios. Os de longe
// caem antes, para a tela limpar toda junta.
const RAIN = Array.from({ length: 64 }, (_, i) => {
  const z = mix(-560, 430, luck(i, 1));
  const span = (900 - z) / 900;
  return {
    z,
    span,
    x: 180 + (luck(i, 2) - 0.5) * 430 * span,
    start: mix(-1.5, 2.5 - 0.7 * (span - 0.5), (i + luck(i, 3)) / 64),
    speed: mix(400, 500, luck(i, 4)),
    pick: luck(i, 5),
    width: mix(84, 112, luck(i, 6)),
    phase: luck(i, 7) * 6.3,
    side: luck(i, 8) < 0.5 ? -1 : 1,
  };
});

export function seriesScene(kit: Kit, { rows }: SeriesData): Scene {
  const order = SETTLE.filter((row) => row < rows);
  const { sheets, size } = kit.pool;
  return {
    seconds: 5.4,
    draw(t) {
      kit.parts.forEach((part) => show(part, t > COVER));
      const { half } = kit.view;
      const cam = frontCamera({ near: 4 });
      const cards: Card[] = [];
      for (const r of RAIN) {
        const q = t - r.start;
        const top = 320 - half * r.span - 90;
        const y = top + r.speed * (half / 320) * q;
        if (q < 0 || y > 660 - top) continue;
        const sway = Math.sin(q * 2.3 + r.phase);
        cards.push({
          at: [r.x + 34 * sway, y, r.z],
          width: r.width,
          layer: Math.floor(r.pick * size),
          turn: [
            38 * Math.sin(q * 1.9 + r.phase * 2),
            r.side * (q * 95 + r.phase * 57),
            20 * Math.cos(q * 2.3 + r.phase),
          ],
          flex: 0.5 * sway,
        });
      }
      order.forEach((row, k) => {
        const p = clamp((t - 1 - k * 0.42) / 2.5);
        if (p === 0) return;
        const left = (1 - p) ** 1.5;
        const side = k % 2 ? 1 : -1;
        const sway = Math.sin(p * 7 + k);
        const near = soft(Math.min(1, p * 1.1));
        const at: Vec = [
          78 + side * 74 * sway * left + 60 * left,
          mix(-10 - half, FIRST_ROW + ROW * row, 1 - (1 - p) ** 2.3),
          mix(420, 0, near),
        ];
        cards.push({
          at,
          width: mix(96, 44, near),
          layer: row,
          turn: [
            46 * Math.sin(p * 6 + k) * left,
            side * 400 * left,
            24 * Math.cos(p * 7 + k) * left,
          ],
          flex: 0.6 * sway * left,
        });
      });
      // Um deles passa rente à câmera e tapa a tela: é quando a lista aparece.
      const pass = (t - COVER) / 0.95;
      if (Math.abs(pass) < 0.75) {
        cards.push({
          at: [180, 320 + (pass * 390 * half) / 320, 700],
          width: 134,
          layer: size > 5 ? 5 : size - 1,
          turn: [pass * 26, pass * -16, 5 + pass * 8],
          flex: 0.12,
        });
      }
      kit.stage.cards(cam, cards, sheets);
    },
  };
}
