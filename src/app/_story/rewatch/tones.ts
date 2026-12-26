import type { RewatchTone } from "@/components/rewatch/rewatch-tone";

// Os tons do Rewatch (`globals.css`) em hex, porque o gerador da imagem não lê
// `oklch`. `surface` não é tom de story.
export type ImageTone = {
  background: string;
  foreground: string;
  soft: string;
  accent: string;
  bar: string;
  // Fundo de placa e de pílula.
  panel: string;
};

const DARK = "#14070d";

export const IMAGE_TONES: Record<Exclude<RewatchTone, "surface">, ImageTone> = {
  pink: {
    background: "#d30f63",
    foreground: "#ffffff",
    soft: "#fdf0f3",
    accent: "#ffffff",
    bar: "rgba(0, 0, 0, 0.24)",
    panel: "rgba(0, 0, 0, 0.24)",
  },
  ink: {
    background: DARK,
    foreground: "#fafafa",
    soft: "#a6a2a3",
    accent: "#ff6897",
    bar: "#2b2828",
    panel: "rgba(255, 255, 255, 0.06)",
  },
  plum: {
    background: "#470438",
    foreground: "#ffffff",
    soft: "#efd2e2",
    accent: "#ffffff",
    bar: "rgba(0, 0, 0, 0.24)",
    panel: "rgba(0, 0, 0, 0.24)",
  },
  navy: {
    background: "#17153b",
    foreground: "#ffffff",
    soft: "#c7c3ee",
    accent: "#ffffff",
    bar: "rgba(255, 255, 255, 0.12)",
    panel: "rgba(255, 255, 255, 0.08)",
  },
  amber: {
    background: "#fcb955",
    foreground: DARK,
    soft: DARK,
    accent: DARK,
    bar: "rgba(20, 7, 13, 0.2)",
    panel: DARK,
  },
  cream: {
    background: "#f7ece5",
    foreground: DARK,
    soft: DARK,
    accent: "#d30f63",
    bar: "#d9c4b4",
    panel: "rgba(20, 7, 13, 0.08)",
  },
  peach: {
    background: "#ffd09a",
    foreground: DARK,
    soft: DARK,
    accent: DARK,
    bar: "rgba(20, 7, 13, 0.2)",
    panel: DARK,
  },
};
