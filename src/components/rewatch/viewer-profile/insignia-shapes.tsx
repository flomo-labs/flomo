import type { ReactNode } from "react";
import type { ViewerProfileId } from "@/domain/recap/profile";

// Desenho das insígnias dos dez perfis, num quadro de 100 por 100. As cores são
// chapadas e fixas, como num brasão, e não mudam com o tema.
export type InsigniaTones = {
  deep: string;
  mid: string;
  light: string;
  glow: string;
};

export type InsigniaShape = {
  outline: string;
  tones: InsigniaTones;
  // Ponto para onde o relevo do campo converge.
  focus: Point;
  // `uid` evita repetir os ids dos recortes entre insígnias na mesma página.
  symbol: (tones: InsigniaTones, uid: string) => ReactNode;
};

type Point = readonly [number, number];

const CREAM = "#fff3e6";

const n = (value: number) => Number(value.toFixed(2));
const path = (points: readonly Point[]) =>
  `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

const polar = (
  radius: number,
  degrees: number,
  [cx, cy]: Point = [50, 50],
): Point => {
  const a = (degrees * Math.PI) / 180;
  return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
};

const polygon = (sides: number, radius: number, start = -90, center?: Point) =>
  Array.from({ length: sides }, (_, i) =>
    polar(radius, start + (360 * i) / sides, center),
  );

// Polígono com as pontas levemente arredondadas.
function rounded(points: readonly Point[], radius: number) {
  const toward = (a: Point, b: Point): Point => {
    const k = Math.min(0.5, radius / Math.hypot(b[0] - a[0], b[1] - a[1]));
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  const corners = points.map((p, i) => {
    const [ax, ay] = toward(p, points.at(i - 1)!);
    const [bx, by] = toward(p, points[(i + 1) % points.length]);
    return `${n(ax)} ${n(ay)}Q${n(p[0])} ${n(p[1])} ${n(bx)} ${n(by)}`;
  });
  return `M${corners.join("L")}Z`;
}

const chevron = (x: number, scale: number) =>
  path([
    [x, 50 - 23 * scale],
    [x + 34 * scale, 50],
    [x, 50 + 23 * scale],
    [x + 10 * scale, 50],
  ]);

const FACE =
  "M19 26C30 31 40 31 50 27C60 31 70 31 81 26C84 52 76 77 50 88C24 77 16 52 19 26Z";

const quote = (x: number) =>
  `M${x} 24H${x + 22}V42C${x + 22} 53 ${x + 15} 59 ${x + 4} 61V52C${x + 9} 50.5 ${x + 11} 48 ${x + 11} 45H${x}Z`;

export const INSIGNIAS: Record<ViewerProfileId, InsigniaShape> = {
  // Escudo com três plays em disparada, o último saindo da borda.
  maratona: {
    outline: "M50 3L88 12V47C88 70 73 87 50 97C27 87 12 70 12 47V12Z",
    tones: {
      deep: "#3b0a28",
      mid: "#c40f58",
      light: "#f0566f",
      glow: "#ffb08f",
    },
    focus: [82, 50],
    symbol: ({ deep, light, glow }) =>
      (
        [
          [23, 0.74, light],
          [34, 0.98, glow],
          [49, 1.24, CREAM],
        ] as const
      ).map(([x, scale, fill]) => (
        <path
          key={x}
          d={chevron(x, scale)}
          fill={fill}
          stroke={deep}
          strokeWidth={5}
          paintOrder="stroke"
        />
      )),
  },
  // Sol nascendo com sete raios, um por dia da semana.
  diario: {
    outline: "M12 50A38 38 0 0 1 88 50V88A6 6 0 0 1 82 94H18A6 6 0 0 1 12 88Z",
    tones: {
      deep: "#4a1804",
      mid: "#c4520a",
      light: "#f08a24",
      glow: "#ffcf7a",
    },
    focus: [50, 66],
    symbol: ({ glow }) => (
      <>
        {Array.from({ length: 7 }, (_, i) => {
          const angle = -180 + 30 * i;
          const tip = i % 2 ? 37 : 33;
          const sun: Point = [50, 61];
          return (
            <path
              key={i}
              d={path([
                polar(21, angle - 5.5, sun),
                polar(tip, angle - 3.2, sun),
                polar(tip, angle + 3.2, sun),
                polar(21, angle + 5.5, sun),
              ])}
              fill={CREAM}
            />
          );
        })}
        <path
          d="M33.5 61A16.5 16.5 0 0 1 66.5 61ZM19 66H81V70.4H19Z"
          fill={CREAM}
        />
        <path d="M27 74H73V78.4H27ZM36 82H64V86.4H36Z" fill={glow} />
      </>
    ),
  },
  // Agulha de bússola inclinada.
  descoberta: {
    outline: path(polygon(8, 47.5, -67.5)),
    tones: {
      deep: "#04302e",
      mid: "#0b6f64",
      light: "#2aa888",
      glow: "#a6e8c8",
    },
    focus: [72, 14],
    symbol: ({ deep, mid, light, glow }) => {
      const tilt = 30;
      const center: Point = [50, 50];
      const north = polar(43, tilt - 90);
      const south = polar(43, tilt + 90);
      const east = polar(11.5, tilt);
      const west = polar(11.5, tilt + 180);
      return (
        <>
          {[1, 2, 4, 5, 7, 8, 10, 11].map((i) => {
            const angle = i * 30 + tilt;
            return (
              <path
                key={i}
                d={path([
                  polar(31, angle - 2.2),
                  polar(36, angle - 2),
                  polar(36, angle + 2),
                  polar(31, angle + 2.2),
                ])}
                fill={glow}
              />
            );
          })}
          <path
            d={path([north, east, south, west])}
            fill={deep}
            stroke={deep}
            strokeWidth={6}
          />
          <path d={path([north, center, west])} fill={CREAM} />
          <path d={path([north, east, center])} fill={glow} />
          <path d={path([south, center, west])} fill={light} />
          <path d={path([south, east, center])} fill={mid} />
          <circle cx="50" cy="50" r="4.4" fill={deep} />
        </>
      );
    },
  },
  // Estrela preenchida até a metade, como uma nota.
  critica: {
    outline: rounded(polygon(5, 51, -90, [50, 54]), 5),
    tones: {
      deep: "#452600",
      mid: "#b87300",
      light: "#e8a91c",
      glow: "#ffe08c",
    },
    focus: [50, 53],
    symbol: ({ deep, glow }, uid) => {
      const star = Array.from({ length: 10 }, (_, i) =>
        polar(i % 2 ? 14.2 : 35, -90 + 36 * i, [50, 53]),
      );
      return (
        <>
          <clipPath id={`${uid}-half`}>
            <path d={path(star.slice(0, 6))} />
          </clipPath>
          <path d={path(star)} fill={deep} stroke={deep} strokeWidth={7} />
          <path d={path([star[0], ...star.slice(5)])} fill={CREAM} />
          <path
            clipPath={`url(#${uid}-half)`}
            d={Array.from(
              { length: 12 },
              (_, i) => `M50 ${n(19.7 + 6.2 * i)}H90`,
            ).join("")}
            stroke={glow}
            strokeWidth={3.4}
          />
        </>
      );
    },
  },
  // Coração com play.
  fidelidade: {
    outline:
      "M50 17C58 4 72 1 82 8C97 18 96 40 86 55C77 69 64 82 50 95C36 82 23 69 14 55C4 40 3 18 18 8C28 1 42 4 50 17Z",
    tones: {
      deep: "#43050f",
      mid: "#a80f27",
      light: "#e2433f",
      glow: "#ffa894",
    },
    focus: [50, 52],
    symbol: ({ mid }) => (
      <>
        <path
          d="M50 38C54 30 63 28 69 33C77 39 75 50 69 57C64 63 57 69 50 75C43 69 36 63 31 57C25 50 23 39 31 33C37 28 46 30 50 38Z"
          fill={CREAM}
        />
        <path d="M44 42L61 51.5L44 61Z" fill={mid} />
      </>
    ),
  },
  // Rolo de filme, com a ponta da película saindo da borda.
  cinema: {
    outline: "M50 3A47 47 0 1 1 49.99 3Z",
    tones: {
      deep: "#17111d",
      mid: "#493d55",
      light: "#83758f",
      glow: "#cfc0dc",
    },
    focus: [50, 50],
    symbol: ({ deep }) => (
      <>
        <path d="M50 66H101V88H62Z" fill={deep} />
        <path d="M50 70H98V84H50Z" fill={CREAM} />
        <path
          d="M75 74H79.2V80H75ZM82.6 74H86.8V80H82.6ZM90.2 74H94.4V80H90.2Z"
          fill={deep}
        />
        <circle cx="50" cy="50" r="34" fill={CREAM} />
        {polygon(5, 20.5).map(([x, y]) => (
          <circle key={x} cx={n(x)} cy={n(y)} r="8.2" fill={deep} />
        ))}
        <circle cx="50" cy="50" r="4.4" fill={deep} />
      </>
    ),
  },
  // Ampulheta.
  "maquina-do-tempo": {
    outline: rounded(polygon(4, 52), 7),
    tones: {
      deep: "#1b093d",
      mid: "#4f22a0",
      light: "#8152e0",
      glow: "#cdb0ff",
    },
    focus: [50, 50],
    symbol: ({ deep, light }) => (
      <>
        <path
          d="M29 22L71 22L53 50L71 78L29 78L47 50Z"
          fill={deep}
          stroke={deep}
          strokeWidth={6}
        />
        <path
          d="M27 20H73V25.5H27ZM27 74.5H73V80H27ZM39 36L61 36L50 53ZM50 55L65.5 71.5L34.5 71.5ZM49 52H51V66H49Z"
          fill={CREAM}
        />
        <path d="M31.5 28.5L68.5 28.5L65.5 33L34.5 33Z" fill={light} />
      </>
    ),
  },
  // Seta que dá a volta e recomeça, com o play no meio.
  bis: {
    outline: rounded(polygon(6, 50), 5),
    tones: {
      deep: "#061a45",
      mid: "#1849b4",
      light: "#4287ea",
      glow: "#acd4ff",
    },
    focus: [50, 50],
    symbol: ({ glow }) => {
      const [, a, b, c, d] = polygon(6, 28);
      const loop = [a, b, c, d].map(([x, y]) => `L${n(x)} ${n(y)}`).join("");
      return (
        <>
          <path
            d={`M52.91 23.68${loop}L${n(d[0])} 53`}
            fill="none"
            stroke={CREAM}
            strokeWidth={9}
          />
          <path d="M45.5 38.5L62 50L45.5 61.5Z" fill={glow} />
          <path
            d={path([
              [d[0] - 12.5, 54],
              [d[0] + 12.5, 54],
              [d[0], 33.5],
            ])}
            fill={CREAM}
          />
        </>
      );
    },
  },
  // Máscara do teatro, metade rindo e metade chorando.
  emocao: {
    outline:
      "M9 14C22 21 36 22 50 16C64 22 78 21 91 14C96 48 88 83 50 97C12 83 4 48 9 14Z",
    tones: {
      deep: "#3a0a41",
      mid: "#93198f",
      light: "#d64fbd",
      glow: "#ffb6e8",
    },
    focus: [50, 20],
    symbol: ({ deep, light }, uid) => (
      <>
        <clipPath id={`${uid}-half`}>
          <path d="M50 0H100V100H50Z" />
        </clipPath>
        <path d={FACE} fill={CREAM} />
        <path d={FACE} fill={light} clipPath={`url(#${uid}-half)`} />
        <path
          d="M27 48C31 40 40 40 44 47C39 45 32 45 27 48ZM56 44C60 51 69 51 73 43C68 46 61 47 56 44ZM50 78C38 77 32 69 31 60C37 64 43 66 50 66ZM50 66C58 66 65 69 69 77C63 74 57 73 50 73Z"
          fill={deep}
        />
        <path
          d="M66 53C69 58 70.5 60 70.5 62.5A4.5 4.5 0 0 1 61.5 62.5C61.5 60 63 58 66 53Z"
          fill={CREAM}
        />
      </>
    ),
  },
  // Balão com aspas.
  conversa: {
    outline:
      "M16 9H84A8 8 0 0 1 92 17V65A8 8 0 0 1 84 73H56L34 95V73H16A8 8 0 0 1 8 65V17A8 8 0 0 1 16 9Z",
    tones: {
      deep: "#04293f",
      mid: "#0a658f",
      light: "#26a0c9",
      glow: "#a4e2f2",
    },
    focus: [18, 12],
    symbol: ({ glow }) => (
      <>
        <path d={quote(23)} fill={CREAM} />
        <path d={quote(53)} fill={glow} />
      </>
    ),
  },
};
