// Contas das animações dos stories do Rewatch: tempo, vetores e câmera. As
// medidas são as do quadro do design (360 de largura, 640 de altura): x para a
// direita, y para baixo e z para quem olha.
export const WIDTH = 360;
export const HEIGHT = 640;

export const clamp = (x: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, x));
export const mix = (a: number, b: number, p: number) => a + (b - a) * p;
export const wrap = (x: number, n: number) => ((x % n) + n) % n;
// O zoom parece constante quando a escala muda em proporção.
export const zoom = (a: number, b: number, p: number) => a * (b / a) ** p;
// Número fixo de 0 a 1 para o item `i`: a mesma cena sai igual toda vez.
export function luck(i: number, k: number) {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

type Ease = (x: number) => number;
export const soft: Ease = (x) => x * x * x * (x * (6 * x - 15) + 10);
export const sine: Ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);
export const glide: Ease = (x) => 1 - (1 - x) ** 2.4;
export const smooth: Ease = (x) => x * x * (3 - 2 * x);
export const line: Ease = (x) => x;

// Quanto do trecho [a, b] já passou no tempo `t`, de 0 a 1.
export const seg = (t: number, a: number, b: number, ease: Ease = soft) =>
  ease(clamp((t - a) / (b - a)));

export type Vec = number[];
export const sub = (a: Vec, b: Vec): Vec => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function unit(a: Vec): Vec {
  const length = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
}
export const mixVec = (a: Vec, b: Vec, p: number): Vec =>
  a.map((v, i) => mix(v, b[i], p));

export type Rotation = [Vec, Vec, Vec];
export const turned = (r: Rotation, v: Vec): Vec => [
  dot(r[0], v),
  dot(r[1], v),
  dot(r[2], v),
];

// Linhas de Rz · Rx · Ry, em graus.
export function rotation(rx: number, ry: number, rz: number): Rotation {
  const [a, b, c] = [rx, ry, rz].map((d) => (d * Math.PI) / 180);
  const multiply = (m: number[][], n: number[][]) =>
    m.map((row) =>
      [0, 1, 2].map(
        (j) => row[0] * n[0][j] + row[1] * n[1][j] + row[2] * n[2][j],
      ),
    );
  const x = [
    [1, 0, 0],
    [0, Math.cos(a), -Math.sin(a)],
    [0, Math.sin(a), Math.cos(a)],
  ];
  const y = [
    [Math.cos(b), 0, Math.sin(b)],
    [0, 1, 0],
    [-Math.sin(b), 0, Math.cos(b)],
  ];
  const z = [
    [Math.cos(c), -Math.sin(c), 0],
    [Math.sin(c), Math.cos(c), 0],
    [0, 0, 1],
  ];
  return multiply(z, multiply(x, y)) as Rotation;
}

// Uma linha [a, b, c, d] aplicada a um ponto.
export const at4 = (row: Vec, p: Vec) => dot(row, p) + row[3];

export type Camera = {
  eye: Vec;
  // Linhas que dão x e y na tela, em pontos do design, antes de dividir por w.
  px: Vec;
  py: Vec;
  pw: Vec;
  // Matriz de projeção, por linhas, para o quadro de 360 por 640.
  rows: [Vec, Vec, Vec, Vec];
};

export type CameraOptions = {
  eye: Vec;
  to: Vec;
  up?: Vec;
  roll?: number;
  focal?: number;
  // Ponto da tela para onde a câmera aponta.
  cx?: number;
  cy?: number;
  near?: number;
  far?: number;
  // Aproxima a imagem inteira a partir do meio da tela. É como a cena cobre uma
  // tela mais alta do que o quadro do design.
  zoom?: number;
};

export function camera({
  eye,
  to,
  up = [0, -1, 0],
  roll = 0,
  focal = 900,
  cx = WIDTH / 2,
  cy = HEIGHT / 2,
  near = 6,
  far = 5000,
  zoom: scale = 1,
}: CameraOptions): Camera {
  const d = unit(sub(to, eye));
  const right = unit(cross(d, [-up[0], -up[1], -up[2]]));
  const down = cross(right, d);
  const [c, s] = [Math.cos(roll), Math.sin(roll)];
  const x = right.map((v, i) => v * c + down[i] * s);
  const y = down.map((v, i) => v * c - right[i] * s);
  const row = (axis: Vec, k: number, offset: number): Vec => [
    ...axis.map((v, i) => v * k + d[i] * offset),
    -dot(axis, eye) * k - dot(d, eye) * offset,
  ];
  const depth = dot(d, eye);
  const z = (far + near) / (far - near);
  const [w2, h2] = [WIDTH / 2, HEIGHT / 2];
  const pw = [...d, -depth];
  return {
    eye,
    px: row(x, focal, cx),
    py: row(y, focal, cy),
    pw,
    rows: [
      row(x, (focal / w2) * scale, ((cx - w2) / w2) * scale),
      row(y, (-focal / h2) * scale, (-(cy - h2) / h2) * scale),
      [
        d[0] * z,
        d[1] * z,
        d[2] * z,
        -depth * z - (2 * far * near) / (far - near),
      ],
      pw,
    ],
  };
}

// A câmera de frente, na distância em que z = 0 fica em tamanho natural.
export const frontCamera = (options: Partial<CameraOptions> = {}) =>
  camera({ eye: [180, 320, 900], to: [180, 320, 0], near: 10, ...options });

// Onde um ponto do espaço cai na tela, e a distância dele.
export function spot(cam: Camera, p: Vec): [number, number, number] {
  const w = at4(cam.pw, p);
  return [at4(cam.px, p) / w, at4(cam.py, p) / w, w];
}

// Curva suave por pontos de controle, medida por comprimento.
export type Track = { length: number; point: (at: number) => Vec };
export function track(points: Vec[], step = 12): Track {
  const at = (i: number) => points[clamp(i, 0, points.length - 1)];
  const curve = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 *
    (2 * b +
      (c - a) * t +
      (2 * a - 5 * b + 4 * c - d) * t * t +
      (3 * b - a - 3 * c + d) * t ** 3);
  const dense: Vec[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    for (let k = 0; k < 40; k++) {
      dense.push(
        at(i).map((_, j) =>
          curve(at(i - 1)[j], at(i)[j], at(i + 1)[j], at(i + 2)[j], k / 40),
        ),
      );
    }
  }
  dense.push(at(points.length - 1));
  let total = 0;
  const lengths = dense.map((p, i) => {
    if (i > 0) total += Math.hypot(...sub(p, dense[i - 1]));
    return total;
  });
  const even: Vec[] = [];
  for (let q = 0, j = 0; q <= total; q += step) {
    while (j < lengths.length - 2 && lengths[j + 1] < q) j++;
    const span = lengths[j + 1] - lengths[j] || 1;
    even.push(mixVec(dense[j], dense[j + 1], (q - lengths[j]) / span));
  }
  return {
    length: (even.length - 1) * step,
    point(q) {
      const i = clamp(q / step, 0, even.length - 1.001);
      const k = Math.floor(i);
      return mixVec(even[k], even[k + 1], i - k);
    },
  };
}
