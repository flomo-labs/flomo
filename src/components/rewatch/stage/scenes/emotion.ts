import type { Reaction } from "@/contracts/reaction";
import {
  cutout,
  HEART,
  IMPACT,
  jigsaw,
  PANE,
  paper,
  pieceStrips,
  shards,
  teardrop,
  THUMB,
  tiles,
} from "../geometry";
import {
  clamp,
  frontCamera,
  glide,
  line,
  luck,
  mix,
  mixVec,
  rotation,
  seg,
  sine,
  smooth,
} from "../math";
import { RAMPS } from "../palette";
import { joined, quad, type Sheets, type Strip } from "../renderer";
import { posterSheets } from "../sheets";
import { cover, show, type Kit, type Scene } from "./scene";

// Emoção do ano: cada grupo de emoções faz uma coisa diferente com o pôster que
// mais a causou. Em todas ele começa tapando a tela, o texto está atrás, e no
// fim ele volta para o lado do texto.

export type EmotionData = { reaction: Reaction; poster: string | null };

const SECONDS = 5.6;
// Canto do pôster grande, tamanho e lugar em que ele descansa, e a luz.
const [LEFT, TOP] = [180 - PANE.width / 2, 320 - PANE.height / 2];
const SMALL = 0.285;
const REST = [103, 336];
const SHINE = [-0.42, -0.5, 0.76, 0];
const PLUMB = [0, 0, 1];

type Play = (kit: Kit, sheets: Sheets) => Scene["draw"];

// Sorteio de -1 a 1.
const either = (i: number, k: number) => luck(i, k) * 2 - 1;

const flatPoster = (x: number, y: number, scale: number) =>
  quad(
    (u, v) => [
      x + (u - 0.5) * PANE.width * scale,
      y + (v - 0.5) * PANE.height * scale,
      0,
    ],
    PLUMB,
  );

// Chocado: trinca, estoura e os cacos ficam suspensos em câmera lenta.
const shatter: Play = (kit, sheets) => {
  const pieces = shards();
  const hits = [0.85, 1.3];
  const burst = 1.75;
  return (t, drift) => {
    const jolt = [...hits, burst].reduce(
      (total, at) =>
        t > at
          ? total + 7 * Math.exp(-(t - at) * 9) * Math.sin((t - at) * 70)
          : total,
      0,
    );
    const push = 1 + 0.03 * clamp(t / burst);
    const fly = Math.max(0, t - burst);
    const open = 1 - Math.exp(-fly * 1.9);
    const rest = clamp((fly - 3.3) / 0.8);
    const strips = pieces.flatMap((p) => {
      const [x, y] = p.center;
      const home = [
        180 + (LEFT + x - 180) * push + jolt,
        320 + (TOP + y - 320) * push + jolt * 0.6,
        0,
      ];
      if (fly === 0) {
        const cracked = t > hits[p.ring < 2 ? 0 : 1] + p.ring * 0.035;
        const lean = cracked ? 3.2 : 0;
        return pieceStrips(
          p,
          home,
          rotation(either(p.id, 31) * lean, either(p.id, 32) * lean, 0),
          push * (cracked ? 0.985 : 1.004),
          cracked ? 1 : 0,
        );
      }
      // Os cacos se juntam de novo no pôster, que nunca mais fecha direito.
      const phase = p.id * 2.4;
      const away = [
        home[0] + (x - IMPACT[0]) * 1.35 * open,
        home[1] + (y - IMPACT[1]) * 1.35 * open,
        (230 + 330 * luck(p.id, 33)) * open,
      ];
      const float = rest * 2.2;
      const gap = SMALL * 1.12;
      const end = [
        REST[0] +
          (x - PANE.width / 2) * gap +
          float * Math.sin(drift * 0.7 + phase),
        REST[1] +
          (y - PANE.height / 2) * gap +
          float * Math.sin(drift * 0.9 + phase * 1.7),
        14 * either(p.id, 36) + 8 * Math.sin(drift * 0.6 + phase),
      ];
      const late = 0.6 * luck(p.id, 40);
      const back = seg(fly, 0.75 + late, 2.75 + late);
      const turn = (k: number, wild: number, calm: number) =>
        either(p.id, k) *
        (3.2 +
          wild * open * (1 - back) * 0.6 +
          calm * back * (1 + 0.35 * Math.sin(drift * 0.5 + phase)));
      return pieceStrips(
        p,
        mixVec(away, end, back),
        rotation(turn(31, 200, 13), turn(32, 200, 13), turn(39, 80, 4)),
        mix(push * 0.985, SMALL, back),
        1,
      );
    });
    const cam = frontCamera({ zoom: cover(kit, t, burst, 4.4) });
    kit.stage.mesh("shard", cam, [joined(strips)], {
      ramp: RAMPS.shock,
      q: SHINE,
      sheets,
    });
  };
};

// Empolgado e entretido: o pôster vira um mosaico de torcida.
// Duas olas passam e ele pula em festa.
const wave: Play = (kit, sheets) => {
  const crowd = tiles(8, 12);
  return (t, drift) => {
    show(kit.parts[0], t > 1.95);
    const strips = crowd.flatMap((p) => {
      const [x, y] = p.center;
      const [u, v] = [x / PANE.width, y / PANE.height];
      const far = (u + v * 1.3) / 2.3;
      const first = seg(t, 0.25 + far * 0.8, 0.85 + far * 0.8, sine);
      const second = seg(t, 1.6 - far * 0.6, 2.2 - far * 0.6, sine);
      const up = Math.sin(Math.PI * first) + Math.sin(Math.PI * second);
      const fly = Math.max(0, t - 1.9 - 0.45 * (1 - v) - 0.12 * luck(p.id, 60));
      const free = [
        LEFT +
          x +
          300 * Math.sin(either(p.id, 61) * 1.1) * fly +
          60 * Math.sin(fly * 3 + p.id) * Math.min(1, fly * 2),
        TOP + y - 620 * fly + 470 * fly * fly,
        200 * fly * (0.4 + luck(p.id, 62)),
      ];
      const late = 0.75 * far + 0.15 * luck(p.id, 63);
      const back = seg(t, 2.7 + late, 4.15 + late);
      // No fim, a ola passa de leve de tempos em tempos.
      const beat =
        t < SECONDS ? 0 : Math.max(0, Math.sin(drift * 1.1 - far * 2.6)) ** 10;
      const end = [
        REST[0] + (x - PANE.width / 2) * SMALL,
        REST[1] + (y - PANE.height / 2) * SMALL,
        16 * beat,
      ];
      const at = mixVec(free, end, back);
      at[1] -= 90 * Math.sin(Math.PI * back);
      const wild = Math.min(1, fly) * (1 - back);
      return pieceStrips(
        p,
        at,
        rotation(
          360 * (first + second) +
            either(p.id, 64) * 520 * Math.min(1, fly * 0.7) * (1 - back),
          either(p.id, 65) * 300 * wild,
          either(p.id, 66) * 160 * wild,
        ),
        mix(1.006, SMALL * 0.97, back),
        fly > 0 || up > 0.01 ? 1 : 0.001,
      );
    });
    const cam = frontCamera({ zoom: cover(kit, t, 1.95, 4.4) });
    kit.stage.mesh("shard", cam, [joined(strips)], {
      ramp: RAMPS.gold,
      q: SHINE,
      sheets,
    });
  };
};

// Tenso e assustado: o pôster é esticado em tiras que tremem e torcem até
// escapar.
const strain: Play = (kit, sheets) => {
  const count = 11;
  const snap = 1.95;
  const rows = 22;
  return (t, drift) => {
    show(kit.parts[0], t > snap); // as frestas não entregam o texto antes
    const pull = clamp(t / snap) ** 2.2;
    const fly = Math.max(0, t - snap);
    const shake = pull * (fly ? Math.exp(-fly * 7) : 1);
    const calm = seg(t, 4.9, SECONDS, line);
    const nerve = calm * (Math.sin(drift * 0.9) > 0.55 ? 0.45 : 0.11);
    const strips = Array.from({ length: count }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      const out = smooth(clamp(fly / (0.75 + 0.35 * luck(i, 71))));
      const late = 0.07 * Math.abs(i - 5);
      const back = seg(t, 2.3 + late, 4.2 + late, glide);
      const scale = back > 0 ? SMALL : 1;
      const width = (PANE.width / count) * scale;
      const place = (i + 0.5 - count / 2) * width;
      const x =
        back > 0
          ? REST[0] + place * 1.03 + nerve * Math.sin(drift * 37 + i * 2.1)
          : 180 + place + 5 * shake * Math.sin(t * 61 + i * 1.9);
      const y =
        back > 0
          ? REST[1] + side * mix(620, 1.3, back)
          : 320 +
            side * 14 * shake * (1 + 0.4 * Math.sin(t * 47 + i)) +
            side * 820 * out;
      const strip: Strip = [];
      for (let r = 0; r <= rows; r++) {
        const v = r / rows;
        const twist =
          back > 0
            ? 300 * (1 - back) * (v - 0.2)
            : 34 * shake * Math.sin(v * Math.PI) +
              16 * shake * Math.sin(v * 9 + t * 23) +
              520 * out * (0.4 + v);
        const a = (side * twist * Math.PI) / 180;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const height = PANE.height * scale * (1 + 0.05 * shake);
        for (const e of [-1, 1]) {
          strip.push(
            x + e * c * width * 0.515,
            y + (v - 0.5) * height,
            e * s * width * 0.5 + side * 2 * shake,
          );
          strip.push(-s, 0, c, (i + 0.5 + e * 0.5) / count, v, 0, 0);
        }
      }
      return strip;
    });
    const cam = frontCamera({ zoom: cover(kit, t, snap, 4.4) });
    kit.stage.mesh("poster", cam, [joined(strips)], { sheets });
  };
};

// Triste e emocionado: uma lágrima cai no pôster, que vira água. As ondas abrem
// e levam a imagem.
const tears: Play = (kit, sheets) => {
  const drops = [0.75, 1.55];
  const fall = 0.62;
  return (t, drift) => {
    const cam = frontCamera({ zoom: cover(kit, t, 3, 4.6) });
    const hole =
      t < drops[1] + 0.25
        ? 0
        : 760 * seg(t, drops[1] + 0.25, drops[1] + 2.4, sine);
    const back = seg(t, 2.45, 4.5, sine);
    const water = (k: number[], strip: Strip) =>
      kit.stage.mesh("water", cam, [strip], { ramp: RAMPS.cold, k, sheets });
    if (hole < 755) {
      water([t - drops[0], t - drops[1], hole, 0], flatPoster(180, 320, 1));
    }
    if (back > 0) {
      water(
        [t - 2.45, 3 + (drift % 7), 470 * back, 1],
        flatPoster(REST[0], REST[1], SMALL),
      );
    }
    for (const at of drops) {
      const q = (t - at) / fall + 1;
      if (q <= 0 || q >= 1) continue;
      const center = [
        226 + LEFT,
        250 + TOP - 40 * (1 - q),
        mix(760, 20, q * q),
      ];
      kit.stage.mesh("solid", cam, teardrop(center, 15), {
        ramp: RAMPS.cold,
        k: [0.12, 0.86, 0.1, 0.3],
        q: [-0.5, -0.75, 0.45, 0],
      });
    }
  };
};

// Com raiva: o pôster pega fogo. A brasa é um mapa de calor que come o papel, e
// o que sobra volta chamuscado.
const burn: Play = (kit, sheets) => {
  const SPARK = 9;
  return (t, drift) => {
    const cam = frontCamera({ zoom: cover(kit, t, 2.9, 4.6) });
    const eaten = 1.42 * seg(t, 0.2, 3.1, (x) => x ** 1.4);
    const back = seg(t, 2.35, 4.6, sine);
    const heat = 1.4 + 0.5 * Math.sin(t * 9) + drift;
    const fire = (k: number[], strip: Strip) =>
      kit.stage.mesh("fire", cam, [strip], { ramp: RAMPS.night, k, sheets });
    if (eaten < 1.4) fire([eaten, heat, 0, 1], flatPoster(180, 320, 1));
    if (back > 0) {
      fire(
        [1.42 * (1 - back), heat, 1, back],
        flatPoster(REST[0], REST[1], SMALL),
      );
    }
    const sparks: Strip[] = [];
    for (let i = 0; i < 70; i++) {
      const born = 0.6 + 3.4 * luck(i, 81);
      const q = (t - born) / (1 + luck(i, 82));
      if (q <= 0 || q >= 1) continue;
      const size = (1.4 + 2.6 * luck(i, 84)) * (1 - q * 0.6);
      const x = 360 * luck(i, 83) + 26 * Math.sin(q * 6 + i);
      const y = 640 - 560 * clamp((born - 0.4) / 2.8) - 260 * q - 90 * q * q;
      sparks.push(
        [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].flatMap(([a, b]) => [
          ...[x + a * size, y + b * size, 30],
          ...PLUMB,
          ...[a, b, SPARK, 1 - q],
        ]),
      );
    }
    if (sparks.length > 0) fire([0, heat, 0, 1], joined(sparks));
  };
};

// Confuso: o pôster é um quebra-cabeça montado errado. As peças trocam de lugar,
// se perdem num redemoinho e se remontam, menos uma, que nunca acha o lado certo.
const puzzle: Play = (kit, sheets) => {
  const [columns, rows] = [4, 6];
  const pieces = jigsaw(columns, rows);
  // Pares que trocam de lugar, com a hora e quantos quartos de volta dão.
  const swaps = [
    [5, 10, 0.35, 1],
    [16, 13, 0.6, 2],
    [2, 7, 0.85, 1],
    [14, 21, 1.05, 3],
    [10, 9, 1.3, 1],
    [17, 5, 1.45, 2],
  ];
  const lost = 14;
  const spill = 2.15;
  // Onde cada peça está e quanto girou, depois das trocas até `t`.
  const shuffled = (t: number) => {
    const now = pieces.map((p) => ({
      at: [LEFT + p.center[0], TOP + p.center[1], 0],
      roll: 0,
    }));
    for (const [a, b, start, quarters] of swaps) {
      const m = seg(t, start, start + 0.62, sine);
      if (m === 0) continue;
      const [from, to] = [now[a], now[b]];
      const arc = Math.sin(Math.PI * m);
      const path = (p: number[], q: number[], side: number) => {
        const v = mixVec(p, q, m);
        v[0] += side * 34 * arc;
        v[2] = (side > 0 ? 150 : 90) * arc;
        return v;
      };
      now[a] = {
        at: path(from.at, to.at, 1),
        roll: from.roll + 90 * quarters * m,
      };
      now[b] = {
        at: path(to.at, from.at, -1),
        roll: to.roll - 90 * quarters * m,
      };
    }
    return now;
  };
  return (t, drift) => {
    show(kit.parts[0], t > spill);
    const now = shuffled(Math.min(t, spill));
    const loose = seg(t, 0.1, 0.4, sine);
    const strips = pieces.flatMap((p) => {
      const { at, roll } = now[p.id];
      const start = spill + 0.35 * luck(p.id, 41);
      const fly = Math.max(0, t - start);
      // Redemoinho: cada peça sai rodando em volta do meio da tela.
      const [dx, dy] = [at[0] - 180, at[1] - 320];
      const swirl = 2.5 * (1 - Math.exp(-fly * 1.1));
      const wide = 1 + 2.4 * fly * fly;
      const [c, s] = [Math.cos(swirl), Math.sin(swirl)];
      const away = [
        180 + (dx * c - dy * s) * wide,
        320 + (dx * s + dy * c) * wide,
        at[2] + p.id * 0.15 * loose + 260 * fly * (0.3 + luck(p.id, 42)),
      ];
      const order = 0.75 * luck(p.id, 43);
      const back =
        p.id === lost ? seg(t, 3.3, 4.7) : seg(t, 2.7 + order, 3.95 + order);
      // A peça perdida tenta encaixar, erra o lado, gira e tenta de novo.
      const tries = Math.max(0, drift - 4.9) / 1.9;
      const turnNow = Math.floor(tries) + seg(tries % 1, 0.45, 0.8, sine);
      const dip =
        seg(tries % 1, 0, 0.18, sine) - seg(tries % 1, 0.28, 0.45, sine);
      const missing = p.id === lost ? 1 : 0;
      const end = [
        REST[0] +
          (p.center[0] - PANE.width / 2) * SMALL +
          missing * 9 * (1 - dip),
        REST[1] +
          (p.center[1] - PANE.height / 2) * SMALL -
          missing * 7 * (1 - dip),
        missing * (30 - 24 * dip),
      ];
      const place = mixVec(away, end, back);
      place[2] += 70 * Math.sin(Math.PI * back);
      const wild = Math.min(1, fly) * (1 - back);
      return pieceStrips(
        p,
        place,
        rotation(
          either(p.id, 44) * (1.6 * loose + 210 * wild),
          either(p.id, 45) * (1.6 * loose + 240 * wild),
          (roll + either(p.id, 46) * 200 * Math.min(1, fly)) * (1 - back) +
            missing * back * (90 + 90 * turnNow),
        ),
        mix(1 - 0.012 * loose, SMALL * 0.985, back),
        Math.max(0.001, loose),
      );
    });
    const cam = frontCamera({ zoom: cover(kit, t, spill, 4.4) });
    kit.stage.mesh("shard", cam, [joined(strips)], {
      ramp: RAMPS.relief,
      q: SHINE,
      sheets,
    });
  };
};

// Batida de coração, tum-tum, em volta de zero.
const beat = (q: number) =>
  q < 0 ? 0 : Math.exp(-q * 7) * Math.sin(q * 19) + 0.6 * lub(q - 0.27);
const lub = (q: number) => (q < 0 ? 0 : Math.exp(-q * 7) * Math.sin(q * 19));

// Amei: o pôster bate como um coração e o calor de cada batida se espalha. O
// miolo sai recortado, a câmera passa pelo buraco e ele vira o pôster pequeno.
const adore: Play = (kit, sheets) => {
  const beats = [0.3, 1.2];
  const free = 1.95;
  const middle: [number, number] = [PANE.width / 2, 330];
  const { plate, core } = cutout(HEART, middle, 168);
  return (t, drift) => {
    show(kit.parts[0], t > free);
    const late = Math.max(0, drift - SECONDS);
    const pump =
      beats.reduce((total, at) => total + beat(t - at), 0) +
      beat(t - free) +
      (t < SECONDS ? 0 : 0.8 * beat(late % 2.4));
    // Antes do corte, miolo e sobra crescem juntos.
    const whole = 1.006 + 0.022 * pump;
    const cam = frontCamera({ zoom: cover(kit, t, free, 4.4) });
    const heat = (lit: number) => ({
      ramp: RAMPS.gold,
      k: [t - beats[0], t - beats[1], 0, lit],
      q: SHINE,
      sheets,
    });
    const rush = seg(t, free, free + 1.45, (x) => x * x);
    if (rush < 1) {
      const strips = plate.flatMap((p) =>
        pieceStrips(
          p,
          [180, 320, 780 * rush],
          rotation(0, 0, 0),
          whole,
          t > free ? 1 : 0.001,
        ),
      );
      kit.stage.mesh("pulse", cam, [joined(strips)], heat(1));
    }
    // Uma volta inteira no ar. A forma muda quando ele está de lado.
    const lift = seg(t, free - 0.05, free + 0.9, sine);
    const back = seg(t, 2.95, 4.6);
    const open = seg(t, 3.5, 4);
    const shape = core(open);
    const place = mixVec(
      [180, 320 + (shape.center[1] - PANE.height / 2) * whole, 0],
      [REST[0], REST[1], 0],
      back,
    );
    place[2] = 130 * lift * (1 - back);
    kit.stage.over();
    kit.stage.mesh(
      "pulse",
      cam,
      [
        joined(
          pieceStrips(
            shape,
            place,
            rotation(
              10 * Math.sin(Math.PI * back),
              360 * seg(t, free + 0.15, 4.5) + 3 * Math.sin(late * 0.6) * open,
              -8 * lift * (1 - back),
            ),
            mix(whole, SMALL * (1 + 0.05 * pump), back),
            t > free ? 1 : 0.001,
            mix(9, 40, lift) * (1 - 0.7 * open),
          ),
        ),
      ],
      heat(1 - back),
    );
  };
};

// Gostei: dois toques no pôster, como numa curtida. O joinha sai recortado, faz
// o gesto e vira o pôster pequeno.
const approve: Play = (kit, sheets) => {
  const taps = [0.35, 0.75];
  const free = 1.6;
  const middle: [number, number] = [PANE.width / 2, 330];
  const { plate, core } = cutout(THUMB, middle, 165);
  return (t, drift) => {
    show(kit.parts[0], t > free);
    const late = Math.max(0, drift - SECONDS);
    const press = [...taps, free].reduce(
      (total, at) =>
        t > at
          ? total + Math.exp(-(t - at) * 8) * Math.sin((t - at) * 16)
          : total,
      0,
    );
    const cam = frontCamera({ zoom: cover(kit, t, free, 4.2) });
    const ripple = (lit: number) => ({
      ramp: RAMPS.gold,
      k: [t - taps[0], t - taps[1], 1, lit],
      q: SHINE,
      sheets,
    });
    // O que sobra do pôster cai para trás e para baixo.
    const drop = Math.max(0, t - free - 0.1);
    if (drop < 1.5) {
      const strips = plate.flatMap((p) => {
        const side = p.id ? -1 : 1;
        return pieceStrips(
          p,
          [
            180 + side * 260 * drop * drop,
            320 - 60 * drop + 620 * drop * drop,
            -26 * press + 160 * drop,
          ],
          rotation(-24 * drop, side * 20 * drop, side * 34 * drop * drop),
          1.012,
          t > free ? 1 : 0.001,
        );
      });
      kit.stage.mesh("pulse", cam, [joined(strips)], ripple(1));
    }
    const lift = seg(t, free - 0.05, free + 0.7, sine);
    const back = seg(t, 3.05, 4.5);
    const open = seg(t, 3.35, 3.8);
    const shape = core(open);
    const place = mixVec(
      [180, 320 + (shape.center[1] - PANE.height / 2) * 1.012, 0],
      [REST[0], REST[1], 0],
      back,
    );
    place[2] = -26 * press * (1 - lift) + 120 * lift * (1 - back);
    // O gesto: a mão deita e sobe passando um pouco do ponto.
    const q = Math.max(0, t - free - 0.55);
    const gesture =
      q > 0
        ? Math.exp(-q * 3.4) * Math.cos(q * 6.5)
        : seg(t, free + 0.05, free + 0.55, sine);
    const nod = t < SECONDS ? 0 : 5 * lub((late % 3.2) - 0.4);
    kit.stage.over();
    kit.stage.mesh(
      "pulse",
      cam,
      [
        joined(
          pieceStrips(
            shape,
            place,
            rotation(
              -14 * lift * (1 - back) + nod,
              -26 * gesture + 360 * back,
              62 * gesture * (1 - back),
            ),
            mix(1.012, SMALL, back),
            t > free ? 1 : 0.001,
            mix(9, 36, lift) * (1 - 0.7 * open),
          ),
        ),
      ],
      ripple(1 - back),
    );
  };
};

// Entediado: o pôster desiste. Solta de um lado, balança, solta do outro e
// escorrega. O pequeno chega sem vontade e fica torto.
const slump: Play = (kit, sheets) => {
  const swing = (q: number, angle: number, pace: number, damp: number) =>
    q <= 0 ? 0 : angle * (1 - Math.exp(-q * damp) * Math.cos(q * pace));
  return (t, drift) => {
    const strips: Strip[] = [];
    const drop = Math.max(0, t - 2);
    if (drop < 2.2) {
      const hang = swing(t - 0.75, 17, 6.2, 2.4);
      const a = (hang * Math.PI) / 180;
      const slide = 105 * drop + 190 * drop * drop;
      const top = [
        LEFT + 8 + (Math.cos(a) * PANE.width) / 2 + 30 * Math.sin(drop * 2),
        TOP + 8 + (Math.sin(a) * PANE.width) / 2 + slide,
        40,
      ];
      const turn = rotation(
        -10 * Math.min(1, drop),
        0,
        hang - 26 * Math.sin(Math.min(1.6, drop) * 1.3),
      );
      const curl =
        0.1 * seg(t, 0.1, 0.8, sine) +
        0.35 * seg(t, 0.75, 1.9, sine) +
        0.5 * Math.min(1, drop);
      strips.push(paper(top, turn, PANE.width, { curl, layer: 0 }));
    }
    const q = clamp((t - 2.9) / 2);
    if (q > 0) {
      const down = 1 - (1 - q) ** 2.2;
      const left = 1 - down;
      const width = PANE.width * SMALL;
      const lean =
        5 +
        swing(t - 4.6, 4, 5, 2.2) +
        1.2 * Math.sin(drift * 0.8) * seg(t, 5.4, 6.4, sine);
      strips.push(
        paper(
          [
            REST[0] + 70 * Math.sin(q * 8) * left,
            mix(-kit.view.half + 60, REST[1] - width * 0.75, down),
            60 + 200 * left,
          ],
          rotation(
            30 * Math.sin(q * 7) * left,
            40 * Math.cos(q * 6) * left,
            lean * down + 34 * Math.cos(q * 8) * left,
          ),
          width,
          { curl: 0.18 + 0.7 * left * Math.sin(q * 9), layer: 0 },
        ),
      );
    }
    const cam = frontCamera({ zoom: cover(kit, t, 2.2, 4.4) });
    kit.stage.stack("paper", cam, strips, sheets);
  };
};

const PLAYS: Record<Reaction, Play> = {
  chocado: shatter,
  com_raiva: burn,
  tenso: strain,
  assustado: strain,
  triste: tears,
  emocionado: tears,
  empolgado: wave,
  entretido: wave,
  amei: adore,
  gostei: approve,
  confuso: puzzle,
  entediado: slump,
};

export const emotionPlay = (reaction: Reaction) => PLAYS[reaction];

export function emotionScene(
  kit: Kit,
  { reaction, poster }: EmotionData,
): Scene {
  const { sheets } = posterSheets(kit.stage, [poster], {
    width: 780,
    size: "w780",
  });
  return { seconds: SECONDS, draw: emotionPlay(reaction)(kit, sheets) };
}
