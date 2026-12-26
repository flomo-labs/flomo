import { block, paper, torus } from "../geometry";
import {
  camera,
  clamp,
  frontCamera,
  luck,
  mix,
  rotation,
  seg,
  sine,
} from "../math";
import { RAMPS } from "../palette";
import { joined, VERTEX, type Strip } from "../renderer";
import { monthSheets } from "../sheets";
import { show, type Kit, type Scene } from "./scene";

// Calendário de parede: as páginas são arrancadas, voam, e no fim caem todas
// sobre a tela. Quando a última passa, a página pronta está atrás.

export type BookendsData = {
  year: number;
  // Dias do primeiro e do último play ("2026-01-01"), marcados nas folhas.
  days: string[];
};

const COVER = 3.72;
const WIDTH = 226;
const TOP = [180, 172, 0];
// Quando cada mês é arrancado: o primeiro com calma, os outros cada vez mais
// depressa.
const TEAR = [
  0.55, 1.05, 1.45, 1.78, 2.05, 2.28, 2.48, 2.65, 2.8, 2.94, 3.07, 3.2,
];
const STORM = Array.from({ length: 46 }, (_, i) => {
  const z = mix(-260, 520, luck(i, 11));
  const span = (900 - z) / 900;
  return {
    z,
    span,
    x: 180 + (luck(i, 12) - 0.5) * 440 * span,
    start: 1.95 + (1.75 * i) / 46 - 0.35 * span,
    speed: mix(470, 600, luck(i, 14)),
    month: Math.floor(luck(i, 15) * 12),
    width: mix(120, 170, luck(i, 16)),
    phase: luck(i, 17) * 6.3,
    side: luck(i, 18) < 0.5 ? -1 : 1,
  };
});

// Página que se solta. Primeiro desce e sai da encadernação, vem para a frente
// e só então voa: nenhum ponto dela volta para trás do suporte.
function torn(i: number, age: number): { free: boolean; strip: Strip } {
  const loose = Math.max(0, age - 0.28);
  const pull = seg(age, 0, 0.42, sine);
  const side = i % 2 ? 1 : -1;
  const l = luck(i, 41);
  const off = seg(loose, 0, 0.16, sine);
  const fly = Math.max(0, loose - 0.1);
  const strip = paper(
    [
      TOP[0] + side * (150 + 260 * l) * fly ** 1.15,
      TOP[1] + 34 * off - (330 + 160 * luck(i, 42)) * fly + 420 * fly * fly,
      3 + (12 - i) * 0.4 + (300 + 250 * luck(i, 43)) * fly,
    ],
    rotation(
      -100 * fly * (0.6 + l),
      side * 130 * fly,
      side * (60 + 70 * l) * fly,
    ),
    WIDTH,
    {
      lift: 0.25 * pull,
      curl:
        1.7 * pull * (1 - 0.6 * clamp(loose * 2)) +
        0.7 * Math.sin(fly * 6 + i) * clamp(fly * 3),
      layer: i,
    },
  );
  let back = Infinity;
  for (let k = 2; k < strip.length; k += VERTEX) {
    back = Math.min(back, strip[k]);
  }
  const push = Math.max(0, 36 * off + 90 * fly - back) * off;
  for (let k = 2; k < strip.length; k += VERTEX) strip[k] += push;
  return { free: loose > 0.1, strip };
}

export function bookendsScene(kit: Kit, { year, days }: BookendsData): Scene {
  const { stage } = kit;
  const months = monthSheets(stage, year, days);
  const wall = [
    ...block(
      [180, 172 + WIDTH * 0.75 + 4, -22],
      [WIDTH + 22, WIDTH * 1.5 + 34, 20],
    ),
    ...block([180, 160, 4], [WIDTH + 22, 30, 30]),
  ];
  const rings = [-62, 62].flatMap((x) => torus([180 + x, 160, 4], 21, 4.5, 90));

  function calendar(t: number) {
    const turn = seg(t, 0, 3.6, sine);
    const cam = camera({
      eye: [mix(-190, 330, turn), mix(170, 330, turn), mix(700, 830, turn)],
      to: [180, 330, 0],
      near: 10,
    });
    stage.mesh("solid", cam, wall, {
      ramp: RAMPS.night,
      k: [0.04, 0.62, 0.1, 0.1],
      q: [-0.55, -0.6, 0.58, 0],
    });
    stage.mesh("solid", cam, rings, {
      k: [0.05, 0.95, 0, 0.1],
      q: [-0.5, -0.7, 0.5, 0],
    });
    const bound: Strip[] = [];
    const loose: Strip[] = [];
    const left = TEAR.filter((at) => t < at + 0.28).length;
    if (left > 0) {
      const top = [TOP[0], TOP[1], 1];
      bound.push(
        paper(top, rotation(0, 0, 0), WIDTH, { curl: 0.02, layer: 12 - left }),
      );
    }
    TEAR.forEach((at, i) => {
      if (t < at || t > at + 1.9) return;
      const { free, strip } = torn(i, t - at);
      (free ? loose : bound).push(strip);
    });
    if (bound.length > 0) {
      stage.mesh("paper", cam, [joined(bound)], { sheets: months });
    }
    if (loose.length > 0) {
      stage.over();
      // A última arrancada fica embaixo das que já voam.
      stage.stack("paper", cam, loose.reverse(), months);
    }
  }

  function storm(t: number) {
    const { half } = kit.view;
    const fall: { z: number; strip: Strip }[] = [];
    for (const r of STORM) {
      const q = t - r.start;
      const top = -10 - half * r.span;
      const y = top + r.speed * (half / 320) * q;
      if (q < 0 || y > 640 - top) continue;
      const sway = Math.sin(q * 2.2 + r.phase);
      const turn = rotation(
        40 * Math.sin(q * 1.8 + r.phase * 2),
        r.side * (q * 80 + r.phase * 57),
        24 * Math.cos(q * 2.2 + r.phase),
      );
      fall.push({
        z: r.z,
        strip: paper([r.x + 38 * sway, y, r.z], turn, r.width, {
          curl: 1.1 * sway,
          layer: r.month,
        }),
      });
    }
    // A última folha passa rente à câmera e tapa a troca.
    const near = (t - COVER) / 0.85;
    if (Math.abs(near) < 0.8) {
      fall.push({
        z: 700,
        strip: paper(
          [180 + near * 40, 210 + near * 420 * (half / 320), 690],
          rotation(near * 22, near * -14, -6 + near * 10),
          150,
          { curl: 0.25 * near, layer: 11 },
        ),
      });
    }
    if (fall.length === 0) return;
    stage.over();
    stage.stack(
      "paper",
      frontCamera({ near: 4 }),
      fall.sort((a, b) => a.z - b.z).map((sheet) => sheet.strip),
      months,
    );
  }

  return {
    seconds: 5.6,
    draw(t) {
      show(kit.parts[0], t > COVER);
      if (t <= COVER) calendar(t);
      storm(t);
    },
  };
}
