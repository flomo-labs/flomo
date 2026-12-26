import { camera, clamp, glide, mix, seg, sine, smooth, spot } from "../math";
import { INK, RAMPS, rgb } from "../palette";
import type { Strip } from "../renderer";
import { project, show, type Kit, type Scene } from "./scene";

// Doze barras correm lado a lado e trocam de posição. O mês campeão arranca,
// cruza a linha primeiro, e a câmera sobe até ver a pista de frente: é o
// gráfico do ano.

export type MonthsData = {
  // Tempo de cada mês, de 0 a 1 (o campeão).
  share: number[];
  // Mês campeão, a partir de 0.
  best: number;
};

const SECONDS = 6.4;
// A escala da corrida: o campeão chega a 62.
const TOP = 62;
// De meio em meio segundo, onde cada mês está. Ninguém lidera por muito tempo,
// e a linha do campeão (a sexta) só passa no fim.
const RACE = [
  [35, 40, 33, 38, 34, 36, 33],
  [33, 37, 41, 35, 31, 38, 30],
  [31, 32, 39, 41, 36, 30, 28],
  [28, 42, 31, 35, 42, 33, 27],
  [37, 29, 45, 36, 41, 30, 26],
  [39, 46, 35, 45, 33, 41, 30],
  [31, 34, 39, 35, 45, 42, 62],
  [30, 36, 47, 38, 43, 49, 44],
  [42, 38, 33, 46, 37, 43, 34],
  [34, 44, 40, 31, 40, 34, 29],
  [40, 33, 36, 43, 32, 39, 36],
  [32, 38, 42, 34, 39, 35, 31],
];
const CHAMPION = 6;
const BEAT = 0.55;
const SPRINT = 760;
const BRAKE = [2.9, 4.0] as const;

// Medidas do gráfico pronto. O texto da página (`months-story.tsx`) usa as
// mesmas.
const SLOT = 26;
const FIRST = 37;
const BASE = 400;
const UNIT = 180 / TOP;

// Chão que ainda falta percorrer: velocidade cheia até a freada, depois para.
function roadLeft(t: number) {
  const [a, b] = BRAKE;
  const q = clamp((t - a) / (b - a));
  return (
    SPRINT * (Math.max(0, a - t) + (b - a) * (0.5 - q + q ** 3 - q ** 4 / 2))
  );
}

const flat = (x0: number, y0: number, x1: number, y1: number): Strip =>
  [
    [x0, y0],
    [x1, y0],
    [x0, y1],
    [x1, y1],
  ].flatMap(([x, y]) => [x, y, 0.05, 0, 0, 1, 0, 0, 0, 0]);

// Barra deitada na pista, com altura. `racing` vai de 1 (corrida) a 0
// (gráfico), e muda o que a cor diz.
function bar(x: number, height: number, tall: number): Strip[] {
  const half = 10;
  const [l, r, y] = [x - half, x + half, BASE - height * UNIT];
  const face = (corners: number[][], kind: number): Strip =>
    corners.flatMap(([a, b, c, u, h]) => [
      ...[a, b, c, 0, 0, 1],
      ...[u, h, kind, half],
    ]);
  const side = (at: number) =>
    face(
      [
        [at, BASE, 0, 0, 0],
        [at, BASE, tall, 0, 0],
        [at, y, 0, 0, height],
        [at, y, tall, 0, height],
      ],
      1,
    );
  return [
    side(l),
    side(r),
    face(
      [
        [l, BASE, 0, 0, 0],
        [r, BASE, 0, 0, 0],
        [l, BASE, tall, 0, 0],
        [r, BASE, tall, 0, 0],
      ],
      1,
    ),
    face(
      [
        [l, BASE, tall, -1, 0],
        [r, BASE, tall, 1, 0],
        [l, y, tall, -1, height],
        [r, y, tall, 1, height],
      ],
      0,
    ),
  ];
}

export function monthsScene(kit: Kit, { share, best }: MonthsData): Scene {
  const ink = rgb(INK);
  const hours = share.map((v) => v * TOP);
  // Quem ganha corre na linha do campeão, e o mês dela fica com a dele.
  const race = share.map((_, m) =>
    m === best ? RACE[CHAMPION] : m === CHAMPION ? RACE[best] : RACE[m],
  );
  const lap = (row: number[], t: number) => {
    const k = Math.min(t / BEAT, 5.999);
    const i = Math.floor(k);
    const q = k - i;
    const at = (j: number) => 37 + 1.4 * (row[clamp(j, 0, 6)] - 37);
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return (
      0.5 *
      (2 * b +
        (c - a) * q +
        (2 * a - 5 * b + 4 * c - d) * q * q +
        (3 * b - a - 3 * c + d) * q ** 3)
    );
  };

  return {
    seconds: SECONDS,
    draw(t) {
      const done = t >= SECONDS;
      const rise = seg(t, 3.5, 5.9);
      const left = roadLeft(t);
      const speed = 1 - smooth(clamp((t - BRAKE[0]) / (BRAKE[1] - BRAKE[0])));
      const settle = seg(t, 2.9, 4.1, sine);
      const sprint = seg(t, 2.6, 3.4, glide);
      const run = hours.map((h, m) => {
        if (done) return h;
        const now = lap(race[m], t);
        const pushed = m === best && t > 2.6 ? mix(now, TOP, sprint) : now;
        return mix(pushed, h, settle);
      });
      const top = Math.max(...run);
      const low = Math.min(...run);

      const kick = seg(t, 2.5, 3, sine) * (1 - rise);
      const shake = speed * (1 - rise);
      const pitch = mix(1.13, 0, rise);
      const distance = mix(132, 900, rise);
      const x =
        mix(mix(158, 193, seg(t, 0.2, 2.9, sine)), 180, rise) +
        0.6 * shake * Math.sin(t * 33);
      const y =
        mix(BASE - 118 - 14 * kick, 320, rise) + 0.5 * shake * Math.sin(t * 41);
      const cam = camera({
        eye: [x, y + Math.sin(pitch) * distance, Math.cos(pitch) * distance],
        to: [x, y, 0],
        up: [0, -Math.cos(pitch), Math.sin(pitch)],
        roll: 0.03 * Math.sin(t * 1.9) * (1 - rise),
        focal: mix(mix(330, 285, kick), 900, rise),
        cy: mix(330, 320, rise),
        near: 5,
        far: 3000,
      });

      // O chão passa: faixas tracejadas entre as raias e a linha de chegada.
      const fade = 1 - seg(t, 3.6, 4.6);
      if (fade > 0) {
        const pace = 84;
        const long = 30 + 26 * speed;
        const first = Math.floor((BASE + 60 + left) / pace);
        const marks: Strip[] = [];
        for (let m = 0; m <= 12; m++) {
          const at = FIRST + (m - 0.5) * SLOT;
          for (let n = 0; n < 15; n++) {
            const from = (first - n) * pace - left;
            marks.push(flat(at - 0.55, from, at + 0.55, from - long));
          }
        }
        kit.stage.mesh("flat", cam, marks, { k: [...ink, 0.34 * fade] });
        const finish = BASE + 330 - left;
        if (finish > -900 && finish < BASE + 160) {
          const line: Strip[] = [];
          for (let c = 0; c < 48; c++) {
            const at = FIRST - SLOT / 2 + c * 6.5;
            const from = finish + ((c + 1) % 2) * 9;
            line.push(flat(at, from, at + 6.5, from - 9));
          }
          kit.stage.mesh("flat", cam, line, { k: [...ink, 1] });
        }
      }

      // De fora para dentro: o lado de uma barra não cobre a vizinha.
      const tall = mix(16, 0.4, rise);
      const round = mix(0.5, 3, rise);
      const racing = 1 - seg(t, 3.5, 5.2, sine);
      const away = (m: number) => Math.abs(FIRST + m * SLOT - x);
      run
        .map((h, m) => ({ h, m }))
        .filter(({ h }) => h > 0.02)
        .sort((a, b) => away(b.m) - away(a.m))
        .forEach(({ h, m }) => {
          const heat = 0.6 + 0.4 * ((h - low) / (top - low || 1)) ** 1.5;
          kit.stage.mesh("bar", cam, bar(FIRST + m * SLOT, h, tall), {
            ramp: RAMPS.hours,
            k: [h, round, UNIT, racing],
            q: [-left, speed, heat, m],
          });
        });

      // A página do story é o chão depois da chegada, na mesma câmera.
      if (done) kit.floor.style.transform = "none";
      else {
        const [px, py, pw] = [cam.px, cam.py, cam.pw].map((r) => [
          r[0],
          r[1],
          r[3] - r[1] * left,
        ]);
        project(kit.floor, px, py, pw, kit.view.unit);
      }
      show(kit.parts[0], left < 900);
      show(kit.parts[1], left < 0.5 && spot(cam, [180, 640, 0])[2] > 60);
    },
  };
}
