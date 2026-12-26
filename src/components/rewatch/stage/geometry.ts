import {
  cross,
  luck,
  mix,
  rotation,
  sub,
  turned,
  unit,
  type Rotation,
  type Vec,
} from "./math";
import type { Strip } from "./renderer";

// Formas usadas em mais de uma cena.

const TAU = Math.PI * 2;

// Folha de papel solta. `top` é o meio da borda de cima, `lift` levanta a folha
// inteira e `curl` enrola a ponta de baixo.
export function paper(
  top: Vec,
  r: Rotation,
  width: number,
  { lift = 0, curl, layer }: { lift?: number; curl: number; layer: number },
): Strip {
  const parts = 10;
  const step = (width * 1.5) / parts;
  const out: Strip = [];
  let [y, z] = [0, 0];
  for (let i = 0; i <= parts; i++) {
    const a = lift + curl * (i / parts) ** 1.4;
    if (i > 0) {
      y += Math.cos(a) * step;
      z += Math.sin(a) * step;
    }
    const front = turned(r, [0, -Math.sin(a), Math.cos(a)]);
    for (const u of [0, 1]) {
      const p = turned(r, [(u - 0.5) * width, y, z]);
      out.push(top[0] + p[0], top[1] + p[1], top[2] + p[2], ...front);
      out.push(u, i / parts, layer, 0);
    }
  }
  return out;
}

// Caixa reta, com a luz medida pela altura.
export function block([x, y, z]: Vec, [w, h, d]: Vec): Strip[] {
  const faces: [Vec, Vec[]][] = [
    [
      [0, 0, 1],
      [
        [-1, -1, 1],
        [1, -1, 1],
        [-1, 1, 1],
        [1, 1, 1],
      ],
    ],
    [
      [0, -1, 0],
      [
        [-1, -1, -1],
        [1, -1, -1],
        [-1, -1, 1],
        [1, -1, 1],
      ],
    ],
    [
      [0, 1, 0],
      [
        [-1, 1, -1],
        [1, 1, -1],
        [-1, 1, 1],
        [1, 1, 1],
      ],
    ],
    [
      [-1, 0, 0],
      [
        [-1, -1, -1],
        [-1, -1, 1],
        [-1, 1, -1],
        [-1, 1, 1],
      ],
    ],
    [
      [1, 0, 0],
      [
        [1, -1, -1],
        [1, -1, 1],
        [1, 1, -1],
        [1, 1, 1],
      ],
    ],
  ];
  return faces.map(([front, corners]) =>
    corners.flatMap((c) => [
      x + (c[0] * w) / 2,
      y + (c[1] * h) / 2,
      z + (c[2] * d) / 2,
      ...front,
      ...[0, 0.5 - c[1] / 2, 0, 0],
    ]),
  );
}

// Superfície fechada em volta de um eixo, de `rows` faixas com `columns` lados.
function wrapped(
  columns: number,
  rows: number,
  point: (a: number, b: number) => { at: Vec; front: Vec; v: number },
): Strip[] {
  const put = (i: number, j: number) => {
    const { at, front, v } = point(i / columns, j / rows);
    return [...at, ...front, 0, v, 0, 0];
  };
  return Array.from({ length: rows }, (_, j) => {
    const strip: Strip = [];
    for (let i = 0; i <= columns; i++) {
      strip.push(...put(i, j), ...put(i, j + 1));
    }
    return strip;
  });
}

export function torus(center: Vec, radius: number, thick: number, pan: number) {
  const r = rotation(0, pan, 0);
  return wrapped(64, 22, (a, b) => {
    const [c, s] = [Math.cos(a * TAU), Math.sin(a * TAU)];
    const k = Math.cos(b * TAU);
    const front = [c * k, s * k, Math.sin(b * TAU)];
    const at = turned(r, [
      radius * c + thick * front[0],
      radius * s + thick * front[1],
      thick * front[2],
    ]);
    return {
      at: center.map((v, i) => v + at[i]),
      front: turned(r, front),
      v: 0,
    };
  });
}

// Lágrima: esfera com a ponta para cima.
export function teardrop(center: Vec, radius: number) {
  return wrapped(28, 18, (a, b) => {
    const [c, s] = [Math.cos(a * TAU), Math.sin(a * TAU)];
    const [k, up] = [Math.sin(b * Math.PI), Math.cos(b * Math.PI)];
    const top = b < 0.5;
    const w = radius * k * (top ? k ** 0.9 : 1);
    return {
      at: [
        center[0] + w * c,
        center[1] - radius * up * (top ? 1.9 : 1),
        center[2] + w * s,
      ],
      front: unit([k * c, -up * 0.7, k * s]),
      v: 1 - b,
    };
  });
}

// Estrela lapidada: dez facetas na frente e dez atrás.
export function star(center: Vec, r: Rotation, radius: number): Strip[] {
  const tip = (i: number): Vec => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? radius * 0.46 : radius;
    return [q * Math.cos(a), q * Math.sin(a), 0];
  };
  return [1, -1].flatMap((side) => {
    const top = [0, 0, side * radius * 0.34];
    return Array.from({ length: 10 }, (_, i) => {
      const [a, b] = [tip(i), tip(i + 1)];
      const n = unit(cross(sub(a, top), sub(b, top)));
      const front = turned(r, n[2] * side < 0 ? n.map((v) => -v) : n);
      return [top, a, b].flatMap((v) => {
        const p = turned(r, v);
        return [...center.map((c, k) => c + p[k]), ...front, ...[0, 0, 0, 0]];
      });
    });
  });
}

// Pôster grande da emoção do ano, que nasce tapando a tela.
export const PANE = { width: 452, height: 678 };

// Pedaço do pôster: contorno em volta do próprio centro.
export type Piece = {
  id: number;
  center: [number, number];
  outline: [number, number][];
  uv: [number, number][];
  // Triângulos que cobrem o contorno, três índices por vez.
  faces: number[];
  // Distância do impacto, em anéis. Só no vidro.
  ring: number;
};

export type Point = [number, number];

const turnOf = (a: Point, b: Point, c: Point) =>
  (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

// Divide um contorno qualquer em triângulos, cortando uma ponta por vez.
function triangles(corners: Point[]): number[] {
  const left = corners.map((_, i) => i);
  const out: number[] = [];
  while (left.length > 3) {
    const n = left.length;
    const isEar = (_: number, i: number) => {
      const [a, b, c] = [-1, 0, 1].map((k) => corners[left[(i + k + n) % n]]);
      if (turnOf(a, b, c) <= 0) return false;
      return !left.some((at) => {
        const p = corners[at];
        if (p === a || p === b || p === c) return false;
        return (
          turnOf(a, b, p) >= 0 && turnOf(b, c, p) >= 0 && turnOf(c, a, p) >= 0
        );
      });
    };
    // Contorno degenerado não tem ponta: corta a primeira e segue.
    const i = Math.max(0, left.findIndex(isEar));
    out.push(left[(i - 1 + n) % n], left[i], left[(i + 1) % n]);
    left.splice(i, 1);
  }
  return [...out, ...left];
}

export function piece(
  id: number,
  center: Point,
  corners: Point[],
  ring = 0,
): Piece {
  return {
    id,
    center,
    ring,
    outline: corners.map(([x, y]) => [x - center[0], y - center[1]]),
    uv: corners.map(([x, y]) => [x / PANE.width, y / PANE.height]),
    faces: triangles(corners),
  };
}

export function tiles(columns: number, rows: number): Piece[] {
  const [w, h] = [PANE.width / columns, PANE.height / rows];
  return Array.from({ length: columns * rows }, (_, id) => {
    const [x, y] = [(id % columns) * w, Math.floor(id / columns) * h];
    return piece(
      id,
      [x + w / 2, y + h / 2],
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ],
    );
  });
}

// Vidro quebrado: raios e anéis em volta do impacto, recortados no pôster.
export const IMPACT: Point = [0.6 * PANE.width, 0.34 * PANE.height];

export function shards(): Piece[] {
  const rays = 13;
  const rings = [0, 0.07, 0.17, 0.31, 0.52, 1.5];
  const knot = (i: number, j: number): Point => {
    const n = i % rays;
    const loose = j > 0 && j < 5;
    const wild = (k: number, by: number) =>
      loose ? by * (luck(n * k + j, by === 0.42 ? 22 : 23) - 0.5) : 0;
    const r = rings[j] * (1 + wild(7, 0.42)) * PANE.height;
    const a = ((n + 0.62 * (luck(n, 21) - 0.5)) / rays) * TAU + wild(5, 0.22);
    return [IMPACT[0] + r * Math.cos(a), IMPACT[1] + r * Math.sin(a)];
  };
  // Corta o que passa de uma borda do pôster.
  const clip = (poly: Point[], axis: 0 | 1, limit: number, sign: number) =>
    poly.flatMap((p, i): Point[] => {
      const q = poly[(i + 1) % poly.length];
      const [inP, inQ] = [p, q].map((v) => sign * (v[axis] - limit) <= 0);
      const m = (limit - p[axis]) / (q[axis] - p[axis] || 1);
      const edge: Point = [mix(p[0], q[0], m), mix(p[1], q[1], m)];
      if (inP) return [inQ ? q : edge];
      return inQ ? [edge, q] : [];
    });
  const out: Piece[] = [];
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < rays; i++) {
      let poly: Point[] = j
        ? [knot(i, j), knot(i + 1, j), knot(i + 1, j + 1), knot(i, j + 1)]
        : [knot(i, 0), knot(i + 1, 1), knot(i, 1)];
      poly = clip(poly, 0, 0, -1);
      poly = clip(poly, 0, PANE.width, 1);
      poly = clip(poly, 1, 0, -1);
      poly = clip(poly, 1, PANE.height, 1);
      if (poly.length < 3) continue;
      const area = poly.reduce((total, p, n) => {
        const q = poly[(n + 1) % poly.length];
        return total + (p[0] * q[1] - q[0] * p[1]) / 2;
      }, 0);
      if (Math.abs(area) < 60) continue;
      if (area < 0) poly.reverse();
      const mean = (axis: 0 | 1) =>
        poly.reduce((total, p) => total + p[axis], 0) / poly.length;
      out.push(piece(out.length, [mean(0), mean(1)], poly, j));
    }
  }
  return out;
}

// Um pedaço no lugar `at`, com espessura e afastado dos vizinhos por `scale`.
// `lit` vai de 0 (pôster inteiro, sem luz própria) a 1 (solto).
export function pieceStrips(
  { outline, uv, faces }: Piece,
  at: Vec,
  r: Rotation,
  scale: number,
  lit: number,
  thick = 9,
): Strip[] {
  const depth = thick * Math.min(1, scale * 1.6);
  const count = outline.length;
  const put = ([x, y]: Point, z: number) => {
    const p = turned(r, [x * scale, y * scale, z]);
    return [at[0] + p[0], at[1] + p[1], at[2] + p[2]];
  };
  // Cada triângulo vira uma tira: as pontas repetidas separam um do outro.
  const order = faces.flatMap((i, k) =>
    k % 3 === 0 ? [i, i] : k % 3 === 2 ? [i, i] : [i],
  );
  const face = (z: number, side: 1 | -1): Strip => {
    const front = turned(r, [0, 0, side]);
    return order.flatMap((i) => [
      ...put(outline[i], z),
      ...front,
      ...uv[i],
      ...[side > 0 ? 0 : 1, lit],
    ]);
  };
  const out = [face(0, 1), face(-depth, -1)];
  if (lit > 0) {
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % count];
      const front = turned(r, unit([q[1] - p[1], p[0] - q[0], 0]));
      const corners: [Point, number][] = [
        [p, 0],
        [q, 0],
        [p, -depth],
        [q, -depth],
      ];
      out.push(
        corners.flatMap(([v, z]) => [
          ...put(v, z),
          ...front,
          ...[0, 0, 1, lit],
        ]),
      );
    });
  }
  return out;
}

// Quebra-cabeça: peças quadradas com um encaixe em cada lado de dentro.
export function jigsaw(columns: number, rows: number): Piece[] {
  const [w, h] = [PANE.width / columns, PANE.height / rows];
  // Metade de um encaixe, do lado reto até a ponta: quanto anda e quanto sai.
  const half: Point[] = [
    [0, 0],
    [0.38, 0.015],
    [0.435, -0.01],
    [0.44, 0.045],
    [0.405, 0.09],
    [0.39, 0.14],
    [0.41, 0.19],
    [0.45, 0.225],
    [0.5, 0.235],
  ];
  const knob = [
    ...half,
    ...half
      .slice(1, -1)
      .reverse()
      .map(([along, out]): Point => [1 - along, out]),
  ];
  // Lado de `a` até `b`. `out` é a direção do encaixe, zero na borda.
  const side = (a: Point, b: Point, out: Point) =>
    (out[0] || out[1] ? knob : [knob[0]]).map(([along, up]): Point => [
      mix(a[0], b[0], along) + out[0] * up,
      mix(a[1], b[1], along) + out[1] * up,
    ]);
  const way = (i: number, j: number, k: number) =>
    luck(j * columns + i, k) > 0.5 ? 1 : -1;
  return Array.from({ length: columns * rows }, (_, id) => {
    const [i, j] = [id % columns, Math.floor(id / columns)];
    const [x, y] = [i * w, j * h];
    // O encaixe entre duas peças é um só: o lado de volta percorre o mesmo.
    const flat = (a: Point, b: Point, back: boolean, out: Point) =>
      back ? [b, ...side(a, b, out).slice(1).reverse()] : side(a, b, out);
    const top = j > 0 ? way(i, j - 1, 91) * h : 0;
    const right = i < columns - 1 ? way(i, j, 92) * w : 0;
    const bottom = j < rows - 1 ? way(i, j, 91) * h : 0;
    const left = i > 0 ? way(i - 1, j, 92) * w : 0;
    return piece(
      id,
      [x + w / 2, y + h / 2],
      [
        ...flat([x, y], [x + w, y], false, [0, top]),
        ...flat([x + w, y], [x + w, y + h], false, [right, 0]),
        ...flat([x, y + h], [x + w, y + h], true, [0, bottom]),
        ...flat([x, y], [x, y + h], true, [left, 0]),
      ],
    );
  });
}

// Formas recortadas do pôster, num quadro de -1 a 1. Começam no alto do meio e
// seguem no sentido do relógio.
export const HEART: Point[] = Array.from({ length: 96 }, (_, i) => {
  const a = (i / 96) * TAU;
  return [
    Math.sin(a) ** 3,
    (-13 * Math.cos(a) +
      5 * Math.cos(2 * a) +
      2 * Math.cos(3 * a) +
      Math.cos(4 * a) -
      2) /
      16,
  ];
});

// Polegar para cima, com os cantos arredondados em três passadas.
export const THUMB: Point[] = [1, 2, 3].reduce<Point[]>(
  (points) =>
    points.flatMap((p, i): Point[] => {
      const q = points[(i + 1) % points.length];
      const at = (m: number): Point => [mix(p[0], q[0], m), mix(p[1], q[1], m)];
      return [at(0.25), at(0.75)];
    }),
  [
    [0.02, -1.04],
    [0.22, -0.98],
    [0.3, -0.76],
    [0.2, -0.3],
    [0.72, -0.32],
    [0.88, -0.18],
    [0.84, -0.02],
    [0.74, 0.04],
    [0.9, 0.12],
    [0.88, 0.3],
    [0.72, 0.36],
    [0.84, 0.46],
    [0.8, 0.62],
    [0.64, 0.67],
    [0.74, 0.77],
    [0.68, 0.94],
    [0.5, 0.96],
    [-0.1, 0.96],
    [-0.36, 0.84],
    [-0.44, 0.8],
    [-0.46, 0.94],
    [-0.94, 0.94],
    [-0.94, -0.12],
    [-0.46, -0.12],
    [-0.42, -0.04],
    [-0.28, -0.14],
    [-0.12, -0.5],
    [-0.1, -0.94],
  ],
);

// Percorre um contorno fechado em `count` passos iguais, a partir do alto do
// meio. Metade dos passos desce pela direita e metade volta pela esquerda.
function walk(points: Point[], count: number): Point[] {
  const cross = (up: boolean) => {
    let best = { at: 0, y: up ? Infinity : -Infinity, point: points[0] };
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length];
      if (p[0] === q[0] || p[0] * q[0] > 0) return;
      const y = mix(p[1], q[1], p[0] / (p[0] - q[0]));
      if (up ? y < best.y : y > best.y) best = { at: i, y, point: [0, y] };
    });
    return best;
  };
  const [top, bottom] = [cross(true), cross(false)];
  const between = (a: typeof top, b: typeof top) => {
    const path = [a.point];
    for (let i = (a.at + 1) % points.length; ; i = (i + 1) % points.length) {
      path.push(points[i]);
      if (i === b.at) break;
    }
    path.push(b.point);
    const far = [0];
    path.forEach((p, i) => {
      if (i > 0) {
        far.push(
          far[i - 1] + Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]),
        );
      }
    });
    return Array.from({ length: count / 2 }, (_, n): Point => {
      const goal = (n / (count / 2)) * far[far.length - 1];
      const i = Math.max(
        1,
        far.findIndex((f) => f >= goal),
      );
      const m = (goal - far[i - 1]) / (far[i] - far[i - 1] || 1);
      return [
        mix(path[i - 1][0], path[i][0], m),
        mix(path[i - 1][1], path[i][1], m),
      ];
    });
  };
  return [...between(top, bottom), ...between(bottom, top)];
}

// Recorta a forma no pôster. `plate` é o que sobra, em duas metades, e
// `core(m)` é o miolo, que vai da forma (0) ao pôster inteiro (1).
export function cutout(shape: Point[], [cx, cy]: Point, size: number) {
  const steps = 120;
  const { width, height } = PANE;
  const inner = walk(shape, steps).map(([x, y]): Point => [
    cx + x * size,
    cy + y * size,
  ]);
  const [w, h] = [width / 2, height / 2];
  const frame = walk(
    [
      [w, -h],
      [w, h],
      [-w, h],
      [-w, -h],
    ],
    steps,
  ).map(([x, y]): Point => [w + x, h + y]);
  const middle: Point = [w, h];
  const half = steps / 2;
  return {
    plate: [
      piece(0, middle, [
        [cx, 0],
        [width, 0],
        [width, height],
        [cx, height],
        ...inner.slice(0, half + 1).reverse(),
      ]),
      piece(1, middle, [
        [cx, height],
        [0, height],
        [0, 0],
        [cx, 0],
        ...[...inner.slice(half), inner[0]].reverse(),
      ]),
    ],
    core: (m: number) =>
      piece(
        2,
        [mix(cx, w, m), mix(cy, h, m)],
        inner.map((p, i): Point => [
          mix(p[0], frame[i][0], m),
          mix(p[1], frame[i][1], m),
        ]),
      ),
  };
}
