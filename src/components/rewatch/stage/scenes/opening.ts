import {
  at4,
  clamp,
  cross,
  frontCamera,
  glide,
  mix,
  sub,
  track,
  unit,
  wrap,
  type Camera,
  type Track,
  type Vec,
} from "../math";
import type { Strip } from "../renderer";
import { cover, show, type Kit, type Scene } from "./scene";

// Montanha-russa de pôsteres. Os vagões passam rente à câmera, um deles cobre a
// tela inteira e, quando sai, o título já está atrás e o trem virou espiral.

const COVER = 2.4;
const WAGON = 96;
const GAP = 104;

// Reta, curva que fecha aos poucos, uma volta e pouco, curva que abre e reta.
// Como a curvatura cresce e some sem degrau, os pôsteres entram e saem em
// tangente.
function spiral(): Vec[] {
  const [radius, lead, ease, step] = [188, 760, 190, 10];
  const turns = Math.PI * 2 * 1.06;
  const total = 2 * (lead + ease) + turns * radius - ease;
  const bend = (s: number) => {
    const q = clamp(Math.min(s - lead, total - lead - s) / ease);
    return (q * q * (3 - 2 * q)) / radius;
  };
  const points: Vec[] = [];
  let [x, y, z] = [0, 0, 0];
  let heading = -(turns - Math.PI * 2) / 2;
  for (let s = 0; s <= total; s += step) {
    if (s % 60 === 0) points.push([x, y, z, heading]);
    const k = bend(s + step / 2);
    heading += (k * step) / 2;
    x -= Math.cos(heading) * step;
    z -= Math.sin(heading) * step;
    heading += (k * step) / 2;
    y += k * step * 29;
  }
  const middle = points[Math.floor(points.length / 2)];
  const drop = points[points.length - 1][1] / 2;
  return points.map(([px, py, pz, h]) => [
    px - middle[0] + 180,
    py - drop + 424 + 26 * Math.cos(h),
    pz - middle[2] - 520 - radius,
  ]);
}

// Subida, curva larga, descida e a passada rente à câmera.
function rush() {
  const loop = Array.from({ length: 17 }, (_, i): Vec => {
    const p = i / 16;
    const a = mix(1.7, -5.5, p);
    const r = mix(330, 300, p);
    return [
      180 + r * Math.sin(a),
      270 + mix(-230, 150, p) + 70 * Math.cos(a) + 70 * Math.sin(i * 1.15),
      40 + r * Math.cos(a),
    ];
  });
  return track([
    [1500, -900, -1500],
    [800, -420, -900],
    ...loop,
    [-250, 420, 60],
    [-200, 350, 420],
    [10, 318, 670],
    [180, 320, 722],
    [350, 322, 670],
    [760, 330, 300],
    [1200, 330, 0],
  ]);
}

type Wagon = { s: number; layer: number };

// Cada pôster é uma tira que acompanha a curva do trilho.
function wagonStrips(cam: Camera, road: Track, wagons: Wagon[]): Strip[] {
  const [parts, rows] = [14, 4];
  return wagons
    .map(({ s, layer }) => {
      let depth = 0;
      const ribs = Array.from({ length: parts + 1 }, (_, i) => {
        const at = s + (i / parts) * WAGON;
        const p = road.point(at);
        const next = unit(sub(road.point(at + 64), p));
        const last = unit(sub(p, road.point(at - 64)));
        const along = unit(next.map((v, k) => v + last[k]));
        // Inclina na curva.
        const down = [0, 1, 0].map((v, k) => v - (next[k] - last[k]) * 0.62);
        const front = unit(cross(along, down));
        depth += at4(cam.pw, p);
        return { p, front, side: cross(front, along), u: i / parts };
      });
      const strip: Strip = [];
      const put = ({ p, front, side, u }: (typeof ribs)[number], v: number) => {
        const h = (v - 0.5) * WAGON * 1.5;
        strip.push(p[0] + side[0] * h, p[1] + side[1] * h, p[2] + side[2] * h);
        strip.push(front[0], front[1], front[2], u, v, layer, 0);
      };
      for (let r = 0; r < rows; r++) {
        if (r > 0) put(ribs[0], r / rows);
        for (const rib of ribs) {
          put(rib, r / rows);
          put(rib, (r + 1) / rows);
        }
        if (r < rows - 1) put(ribs[parts], (r + 1) / rows);
      }
      return { depth, strip };
    })
    .sort((a, b) => b.depth - a.depth)
    .map((wagon) => wagon.strip);
}

export function openingScene(kit: Kit): Scene {
  const road = rush();
  const coil = track(spiral());
  const cars = Math.floor(coil.length / GAP);
  // Onde o trilho passa bem na frente da câmera.
  let pass = 0;
  let best = Infinity;
  for (let s = road.length / 2; s < road.length; s += 4) {
    const [x, , z] = road.point(s);
    const distance = Math.abs(x - 180) + Math.abs(z - 722);
    if (distance < best) [best, pass] = [distance, s];
  }
  const { sheets, size } = kit.pool;
  return {
    seconds: 5.2,
    draw(t, drift) {
      const after = t >= COVER;
      show(kit.parts[0], after);
      // Desce com pressa e segura na hora de cobrir a tela.
      const lead =
        pass +
        (after
          ? (t - COVER) * 470 + 900 * (t - COVER) ** 2
          : -(COVER - t) * 470 - 300 * (COVER - t) ** 1.9);
      const cam = frontCamera({
        roll: after ? 0 : 0.1 * Math.sin((t / COVER) * Math.PI * 2),
        near: 40,
        zoom: cover(kit, t, COVER, 4.8),
      });
      const wagons: Wagon[] = [];
      for (let i = after ? 0 : -1; i < (after ? 1 : 20); i++) {
        const s = lead - WAGON / 2 - i * GAP;
        if (s > 0 && s < road.length - 100) {
          wagons.push({ s, layer: wrap(3 - i, size) });
        }
      }
      if (after) {
        const slide =
          1500 * (glide(clamp((t - COVER + 0.3) / 3.2)) - 1) + drift * 9;
        const train = Array.from({ length: cars }, (_, i) => ({
          s: wrap((i * coil.length) / cars + slide, coil.length - 1),
          layer: i % size,
        }));
        kit.stage.mesh("poster", cam, wagonStrips(cam, coil, train), {
          sheets,
        });
        kit.stage.over();
      }
      kit.stage.mesh("poster", cam, wagonStrips(cam, road, wagons), { sheets });
    },
  };
}
