import { mix } from "./math";

// Mapas de calor das cenas: sete cores, da sombra à luz. A cor sempre diz algo
// (quanta luz, quantas horas, que altura tem o relevo), nunca é só enfeite.
export type Ramp = readonly number[][];

export const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

const ramp = (...colors: string[]): Ramp => colors.map(rgb);

export const RAMPS = {
  steel: ramp(
    "#0f060c",
    "#4b0f30",
    "#d3135f",
    "#f3755a",
    "#f5cdb6",
    "#aed0ea",
    "#3f7ff0",
  ),
  hours: ramp(
    "#1b0a20",
    "#540d46",
    "#a90f5c",
    "#e0246a",
    "#ee5f55",
    "#f68f4b",
    "#ffbb62",
  ),
  night: ramp(
    "#12061c",
    "#3f0f4f",
    "#86156b",
    "#d6246c",
    "#f36a59",
    "#fdaa6c",
    "#ffe2b4",
  ),
  gold: ramp(
    "#1c0618",
    "#5a0c3c",
    "#b3134f",
    "#ea4b45",
    "#f98d43",
    "#ffc566",
    "#fff0c4",
  ),
  shock: ramp(
    "#4a0526",
    "#86083f",
    "#c50c58",
    "#ef3f79",
    "#fb8a8e",
    "#ffc4a6",
    "#fff0d8",
  ),
  cold: ramp(
    "#0e0b16",
    "#1e1b36",
    "#3d3c69",
    "#6f76a8",
    "#a7b3cf",
    "#d9e1ea",
    "#ffffff",
  ),
  relief: ramp(
    "#0c0614",
    "#390b3d",
    "#8b0e57",
    "#dc1c69",
    "#ef6a5d",
    "#f5a583",
    "#ffd3a6",
  ),
};

export const INK = "#14070d";
export const CREAM = "#f7ede4";
export const PINK = "#d50b5e";

// Cor CSS num ponto do mapa (0 a 1).
export function rampColor(colors: Ramp, at: number) {
  const x = at * (colors.length - 1);
  const k = Math.min(colors.length - 2, Math.floor(x));
  const [r, g, b] = colors[k].map((v, i) =>
    Math.round(255 * mix(v, colors[k + 1][i], x - k)),
  );
  return `rgb(${r} ${g} ${b})`;
}
