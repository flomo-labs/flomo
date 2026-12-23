// Cores da imagem do story, em hex: o gerador não lê `oklch` nem as variáveis
// do CSS. São os tokens do tema escuro, que é o único da imagem.
export const STORY_COLORS = {
  background: "#0a0a0a",
  foreground: "#fafafa",
  muted: "#a1a1a1",
  surface: "#2b2828",
  primary: "#ff6897",
  primaryOnPhoto: "#ff9fba",
  white: "#ffffff",
  whiteSoft: "rgba(255, 255, 255, 0.8)",
} as const;

export const STORY_SIZE = { width: 1080, height: 1920 } as const;
