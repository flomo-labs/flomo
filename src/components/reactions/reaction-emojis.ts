import type { Reaction } from "@/contracts/reaction";

// Emoji de cada reação (decisão do Renato, #559): só ilustra; o texto do
// rótulo sempre aparece junto, para leitor de tela e para quem não vê o emoji.
export const REACTION_EMOJI: Record<Reaction, string> = {
  amei: "😍",
  gostei: "👍",
  chocado: "😲",
  emocionado: "🥹",
  entretido: "😄",
  assustado: "😱",
  entediado: "😴",
  empolgado: "🤩",
  confuso: "😵‍💫",
  tenso: "😬",
  triste: "😢",
  com_raiva: "😠",
};
