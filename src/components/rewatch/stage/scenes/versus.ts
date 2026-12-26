import { frontCamera, mix, seg, wrap } from "../math";
import { RAMPS } from "../palette";
import type { Strip } from "../renderer";
import { show, type Kit, type Scene } from "./scene";

// Trilhos de luz correm todos para o mesmo lado, menos um. No fim viram as duas
// barras: a nota da pessoa e a do público.

export type VersusData = {
  // Notas de 0 a 10.
  mine: number;
  public: number;
};

const LANES = 13;
const MINE = 6;
// Barra do público, a única que fica das outras doze.
const PUBLIC = 5;
// Altura das duas barras. O texto da página fica logo acima delas.
const BARS = { mine: 446, public: 498 };

export function versusScene(kit: Kit, data: VersusData): Scene {
  const lane = (i: number, t: number): Strip => {
    const flat = seg(t, 2.6, 5.2);
    const p = seg(t, 0.2, 4.6);
    const bend = 1 - flat;
    const mine = i === MINE;
    const half = mix(mix(25, 12, seg(t, 0.8, 3)), 6, flat);
    const length = 312 * Math.max(0.04, (mine ? data.mine : data.public) / 10);
    const row = (i - MINE) * mix(44, 30, p);
    const point = (u: number) => {
      const wave = 330 + row + 90 * Math.sin(u * 5.2 + 0.4) * bend;
      return [
        mix(-420 + u * 1200, 24 + u * length, flat),
        mix(wave, mine ? BARS.mine : BARS.public, flat) +
          26 * Math.sin(u * 9 + 1.4) * bend,
        (mix(330, 0, p) + 150 * Math.sin(u * 4 + i * 0.05)) * bend +
          (mine ? 4 : i * 0.25),
      ];
    };
    const strip: Strip = [];
    const seed = wrap(i * 0.377, 1);
    const steps = 60;
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      const [a, b] = [point(u), point(u + 0.004)];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const size = half / Math.hypot(dx, dy);
      for (const side of [1, -1]) {
        strip.push(a[0] - dy * size * side, a[1] + dx * size * side, a[2]);
        strip.push(0, 0, 1, u * 1200, side, seed, Number(mine));
      }
    }
    return strip;
  };

  return {
    seconds: 5.4,
    draw(t, drift) {
      show(kit.parts[0], t > 1);
      show(kit.parts[1], t > 4.4);
      const flat = seg(t, 2.6, 5.2);
      const cam = frontCamera({ roll: mix(-0.55, 0, seg(t, 0.2, 4.6)) });
      const glow = 1 - 0.75 * flat;
      const time = t * 0.9 + drift * 0.25;
      const others =
        flat < 1
          ? Array.from({ length: LANES }, (_, i) => i).filter((i) => i !== MINE)
          : [PUBLIC];
      kit.stage.mesh(
        "rail",
        cam,
        others.map((i) => lane(i, t)),
        { ramp: RAMPS.cold, k: [time, glow, 0.6, 0] },
      );
      kit.stage.mesh("rail", cam, [lane(MINE, t)], {
        ramp: RAMPS.hours,
        k: [time, glow, 0.72, 0],
      });
    },
  };
}
