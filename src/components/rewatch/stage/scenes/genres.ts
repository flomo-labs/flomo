import { camera, mix, seg, sine, unit, zoom } from "../math";
import { RAMPS } from "../palette";
import type { Strip } from "../renderer";
import { show, type Kit, type Scene } from "./scene";

// Mapa de calor visto de cima. A câmera desce e as manchas viram montanhas: a
// altura é a quantidade de títulos de cada gênero.

export type GenresData = {
  // Títulos dos três primeiros gêneros, de 0 a 1 (o primeiro).
  share: number[];
};

// Centro e largura de cada montanha, embaixo do nome do gênero.
const PLACES = [
  [84, 0, 84],
  [212, -16, 56],
  [306, 10, 44],
];
const TALL = 215;

function altitude(x: number, z: number, share: number[]) {
  const wobble =
    1 + 0.11 * Math.sin(x / 23 + z / 41) + 0.08 * Math.sin(z / 17 - x / 31);
  let h = 0;
  share.forEach((size, i) => {
    const [cx, cz, radius] = PLACES[i];
    const d = (Math.hypot(x - cx, (z - cz) * 1.05) / radius) * wobble;
    h += size * Math.exp(-(d ** 1.55) * 1.5);
  });
  // O chão também tem relevo.
  const plain =
    0.17 +
    0.075 * Math.sin(x / 61 + 1.3 * Math.sin(z / 83)) +
    0.06 * Math.sin(z / 47 - x / 97 + 2) +
    0.03 * Math.sin((x + z) / 29);
  const ripple = 1 + 0.025 * Math.sin(x / 7.3 + 2 * Math.sin(z / 9));
  return Math.min(1, plain * (1 - Math.min(1, h * 1.6)) + h * ripple);
}

function terrain(share: number[]): Strip[] {
  const [x0, z0, step, columns, rows] = [-330, -330, 6, 170, 140];
  // Ao longe o chão se curva, como um horizonte.
  const sink = (z: number) => (z < -70 ? ((z + 70) / 16) ** 2 * 0.62 : 0);
  const line = Array.from({ length: rows + 1 }, (_, j) => {
    const z = z0 + j * step;
    return Array.from({ length: columns + 1 }, (_, i) => {
      const x = x0 + i * step;
      const h = altitude(x, z, share);
      const slope = (dx: number, dz: number) =>
        ((altitude(x + dx, z + dz, share) - altitude(x - dx, z - dz, share)) *
          TALL) /
        4;
      const n = unit([slope(2, 0), -1, slope(0, 2)]);
      return [x, -h * TALL + sink(z), z, ...n, 0, h, 0, 0];
    });
  });
  return line
    .slice(0, -1)
    .map((row, j) =>
      row.flatMap((vertex, i) => [...vertex, ...line[j + 1][i]]),
    );
}

export function genresScene(kit: Kit, { share }: GenresData): Scene {
  const hills = kit.stage.keep(terrain(share));
  return {
    seconds: 5.2,
    draw(t) {
      show(kit.parts[0], t > 0.9);
      const p = seg(t, 0.4, 4.9);
      const up = seg(t, 1.5, 5, sine);
      const pitch = mix(1.5, 0.42, p);
      const distance = zoom(150, 900, p);
      const to = [mix(96, 180, p), 0, mix(-10, 20, p)];
      const cam = camera({
        eye: [
          to[0],
          -Math.sin(pitch) * distance,
          to[2] + Math.cos(pitch) * distance,
        ],
        to,
        up: [0, -Math.cos(pitch), -Math.sin(pitch)],
        roll: mix(-0.9, 0, p),
        cy: mix(320, 528, p),
        near: 10,
        far: 4000,
      });
      // As montanhas crescem do chão.
      const grown = Math.max(0.02, up);
      for (const row of cam.rows) row[1] *= grown;
      kit.stage.mesh("relief", cam, hills, {
        ramp: RAMPS.relief,
        k: [1 - up, 0, 0, 0],
      });
    },
  };
}
