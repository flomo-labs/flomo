import {
  camera,
  clamp,
  mix,
  mixVec,
  seg,
  sine,
  smooth,
  soft,
  type Vec,
} from "../math";
import { RAMPS } from "../palette";
import type { Strip } from "../renderer";
import { numberSheets } from "../sheets";
import { show, type Kit, type Scene } from "./scene";

// Um dominó por episódio: um puxa o outro. O último cai em cima da câmera, e o
// número do dia estava atrás dele.

export type MarathonData = { views: number };

const SECONDS = 6;
const GROUND = 560;
// Quando o último começa a cair.
const HEAD = 3.35;
const PATH = [
  [470, -560],
  [392, -575],
  [318, -550],
  [262, -498],
  [232, -430],
  [222, -358],
  [210, -288],
  [192, -220],
  [182, -148],
  [180, -74],
  [180, 0],
];

// Caixa que tomba em torno da aresta da frente.
function domino([x, y, z]: Vec, head: number, fall: number, layer: number) {
  const [w, h, d] = [41, 140, -15];
  const front = [Math.sin(head), Math.cos(head)];
  const right = [front[1], -front[0]];
  const [c, s] = [Math.cos(fall), Math.sin(fall)];
  const point = ([a, b, k]: Vec) => {
    const f = k * c + b * s;
    return [
      x + right[0] * a + front[0] * f,
      y - (b * c - k * s),
      z + right[1] * a + front[1] * f,
    ];
  };
  const side = (n: Vec, corners: Vec[], numbered = 0): Strip => {
    const p = point(n);
    return corners.flatMap(([a, b, k, u, v]) => [
      ...point([a, b, k]),
      ...[p[0] - x, p[1] - y, p[2] - z],
      ...[u, v, numbered, layer],
    ]);
  };
  return [
    side(
      [0, 0, 1],
      [
        [-w, 0, 0, 0, 0],
        [w, 0, 0, 1, 0],
        [-w, h, 0, 0, 1],
        [w, h, 0, 1, 1],
      ],
      1,
    ),
    side(
      [0, 0, -1],
      [
        [w, 0, d, 0, 0],
        [-w, 0, d, 1, 0],
        [w, h, d, 0, 1],
        [-w, h, d, 1, 1],
      ],
      1,
    ),
    side(
      [-1, 0, 0],
      [
        [-w, 0, d, 0, 0],
        [-w, 0, 0, 1, 0],
        [-w, h, d, 0, 1],
        [-w, h, 0, 1, 1],
      ],
    ),
    side(
      [1, 0, 0],
      [
        [w, 0, 0, 0, 0],
        [w, 0, d, 1, 0],
        [w, h, 0, 0, 1],
        [w, h, d, 1, 1],
      ],
    ),
    side(
      [0, 1, 0],
      [
        [-w, h, 0, 0, 1],
        [w, h, 0, 1, 1],
        [-w, h, d, 0, 1],
        [w, h, d, 1, 1],
      ],
    ),
  ];
}

export function marathonScene(kit: Kit, { views }: MarathonData): Scene {
  // Em dia com mais de onze, a fila mostra os últimos.
  const count = Math.min(views, PATH.length);
  const last = count - 1;
  const path = PATH.slice(PATH.length - count);
  const numbers = numberSheets(
    kit.stage,
    path.map((_, i) => views - last + i),
  );
  const heads = path.map((_, i) => {
    if (i === last) return 0;
    const [a, b] = [path[Math.max(0, i - 1)], path[i + 1]];
    return Math.atan2(b[0] - a[0], b[1] - a[1]);
  });
  // A fila começa devagar, acelera e segura antes do último.
  const falls = (i: number) =>
    mix(
      0.12,
      HEAD - 0.3,
      Math.acos(1 - i / (last * 0.54)) / Math.acos(1 - 1 / 0.54),
    );

  return {
    seconds: SECONDS,
    draw(t) {
      show(kit.parts[0], t > HEAD - 0.32);
      const end = 90 * seg(t, HEAD - 0.3, HEAD + 0.6, smooth);
      // Cada um encosta no próximo e só termina de cair quando ele cede.
      const angle = (i: number) => {
        if (i === last) return end;
        const lean = 24 * seg(t, falls(i), falls(i + 1), (q) => q * q);
        if (i === last - 1) return lean + 0.59 * end;
        return lean + 53 * seg(t, falls(i + 1), falls(i + 1) + 0.6, sine);
      };

      const follow = seg(t, 0.15, HEAD, sine);
      const close = seg(t, HEAD - 1.1, HEAD - 0.35, sine);
      const out = seg(t, HEAD - 0.3, SECONDS, (x) => soft(x ** 0.62));
      const lead = clamp(follow * last * 1.02, 0, last);
      const j = Math.min(last - 1, Math.floor(lead));
      const px = mix(path[j][0], path[j + 1][0], lead - j);
      const pz = mix(path[j][1], path[j + 1][1], lead - j);
      const eye = mixVec(
        mixVec(
          [
            px + 190 * (1 - follow),
            GROUND - mix(150, 78, follow),
            pz + mix(230, 168, follow),
          ],
          [180, GROUND - 72, 90],
          close,
        ),
        [180, GROUND - 520, 640],
        out,
      );
      const to = mixVec(
        mixVec(
          [px - 30 * (1 - follow), GROUND - 60, pz],
          [180, GROUND - 70, 0],
          close,
        ),
        [180, GROUND - 226, -120],
        out,
      );
      const tall = Math.max(1, kit.view.half / 320);
      const cam = camera({
        eye,
        to,
        focal: mix(430, 760, out),
        cy: mix(320, 428, out),
        near: 4,
        far: 4000,
        zoom: mix(tall, 1, seg(t, HEAD - 0.2, SECONDS - 0.4)),
      });
      path.forEach(([x, z], i) => {
        kit.stage.mesh(
          "solid",
          cam,
          domino([x, GROUND, z], heads[i], (angle(i) * Math.PI) / 180, i),
          {
            ramp: RAMPS.night,
            k: [0.02 + 0.03 * (i + PATH.length - count), 0.5, 0.2, 0.12],
            q: [-0.6, -0.55, 0.6, 0],
            sheets: numbers,
          },
        );
      });
    },
  };
}
