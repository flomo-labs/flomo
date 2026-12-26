import {
  camera,
  clamp,
  cross,
  mix,
  seg,
  sine,
  soft,
  spot,
  sub,
  unit,
  type Vec,
} from "../math";
import { RAMPS } from "../palette";
import type { Strip } from "../renderer";
import { yearSheets } from "../sheets";
import { show, type Kit, type Scene } from "./scene";

// Um túnel com curvas. Os anos passam pelas paredes, e no fim, na luz, está a
// década certa.

export type EraData = {
  // Anos na parede, do atual ao da década (até 17).
  years: number[];
};

const LENGTH = 5000;
const RADIUS = 160;
// Onde a câmera para, antes da saída.
const STOP = 168;
const FIRST = 330;

// As curvas somem perto da saída: o fim é reto.
function center(s: number): Vec {
  const q = clamp((LENGTH - 520 - s) / 900);
  const bend = q * q * (3 - 2 * q);
  return [
    (230 * Math.sin(s / 470) + 90 * Math.sin(s / 260 + 1)) * bend,
    170 * Math.sin(s / 610 + 2) * bend,
    -s,
  ];
}

// Ponto da parede na distância `s` e no ângulo `a`.
function onWall(s: number, a: number, radius: number): Vec {
  const along = unit(sub(center(s + 6), center(s - 6)));
  const right = unit(cross([0, -1, 0], along));
  const side = cross(along, right);
  const down = side[1] < 0 ? side.map((v) => -v) : side;
  const [x, y] = [radius * Math.cos(a), radius * Math.sin(a)];
  return center(s).map((v, i) => v + x * right[i] + y * down[i]);
}

const START = -60;
const RINGS = 200;
const RING = (LENGTH - START) / RINGS;

function wall(): Strip[] {
  const sides = 56;
  return Array.from({ length: RINGS }, (_, i) => {
    const strip: Strip = [];
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      for (const s of [START + i * RING, START + (i + 1) * RING]) {
        strip.push(...onWall(s, a, RADIUS), 0, 0, 0, s, a, 0, 0);
      }
    }
    return strip;
  });
}

// Os anos ficam pintados na parede: esquerda, direita e teto, em rodízio. Nos
// lados correm para o fundo, no teto acompanham a curva.
function painted(count: number, gap: number): Strip[] {
  const [columns, rows] = [18, 8];
  return Array.from({ length: count }, (_, i) => {
    const s = FIRST + i * gap;
    const strip: Strip = [];
    const put = (u: number, v: number) => {
      let z = s + 190 * v;
      let a = -Math.PI / 2 + (u - 0.5) * 2.1;
      if (i % 3 === 0) {
        z = s + u * 330;
        a = Math.PI + 0.46 * (1 - 2 * v);
      } else if (i % 3 === 1) {
        z = s + (1 - u) * 330;
        a = 0.46 * (2 * v - 1);
      }
      strip.push(...onWall(z, a, RADIUS - 3), u, v, 0, z, a, 1, i);
    };
    for (let r = 0; r < rows; r++) {
      if (r > 0) put(0, r / rows);
      for (let k = 0; k <= columns; k++) {
        put(k / columns, r / rows);
        put(k / columns, (r + 1) / rows);
      }
      if (r < rows - 1) put(1, (r + 1) / rows);
    }
    return strip;
  });
}

export function eraScene(kit: Kit, { years }: EraData): Scene {
  const { stage } = kit;
  const gap = 4288 / Math.max(8, years.length - 1);
  const labels = yearSheets(stage, years);
  const rings = stage.keep(wall());
  const signs = stage.keep(painted(years.length, gap));

  return {
    seconds: 5.6,
    draw(t, drift) {
      const ride = (x: number) => sine(x) * 0.6 + soft(x) * 0.4;
      const s = (LENGTH - STOP) * seg(t, -0.5, 5.2, ride);
      const end = seg(t, 4, 5.2);
      const bank =
        (center(s + 420)[0] - 2 * center(s + 210)[0] + center(s)[0]) * 0.0022;
      const cam = camera({
        eye: center(s),
        to: center(s + mix(260, 200, end)),
        roll: bank * (1 - end),
        focal: 310,
        cy: mix(320, 236, end),
        near: 4,
        far: 2600,
      });
      const look = {
        ramp: RAMPS.relief,
        k: [s, LENGTH, drift * 0.25, seg(t, 4.1, 5.3, sine)],
        sheets: labels,
      };
      // Só o trecho à frente da câmera.
      const near = <T>(list: T[], from: number, step: number) =>
        list.slice(
          Math.max(0, Math.floor((s - 420 - from) / step)),
          Math.max(0, Math.ceil((s + 2300 - from) / step)),
        );
      stage.mesh("tunnel", cam, near(rings, START, RING), look);
      stage.mesh("tunnel", cam, near(signs, FIRST, gap), look);

      // A página está na saída do túnel e cresce junto com ela.
      const [x, y, w] = spot(cam, center(LENGTH));
      const size = clamp(STOP / w);
      const { unit: px } = kit.view;
      kit.floor.style.transform = `translate(${(x - 180 * size) * px}px, ${(y - 236 * size) * px}px) scale(${size})`;
      show(kit.floor, w > 0);
      kit.tint(t < 4.75);
    },
  };
}
