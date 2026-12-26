import type { RewatchMedal } from "@/contracts/rewatch-card";
import type { ViewerProfileId } from "@/domain/recap/profile";

// Fundo, apoio e destaque da medalha de uma cor: o tom escuro da cor de cada
// time (os matizes são os das insígnias). Em hex, porque o gerador da imagem
// não lê `oklch`.
const SINGLE: Record<ViewerProfileId, [string, string, string]> = {
  maratona: ["#400724", "#e0b7c6", "#febbd4"],
  diario: ["#3c1300", "#e1bbaa", "#fec1a6"],
  descoberta: ["#01282a", "#9fced1", "#85e3e8"],
  critica: ["#2d1f01", "#d3c2a0", "#eccd8c"],
  fidelidade: ["#43060e", "#e3b8b7", "#febebd"],
  cinema: ["#141b4c", "#b8c3e5", "#c1cfff"],
  "maquina-do-tempo": ["#281446", "#c8bee1", "#d7c7fe"],
  bis: ["#00233f", "#abc8e3", "#abd6fe"],
  emocao: ["#360d39", "#d5bad6", "#f0bdf2"],
  conversa: ["#00291a", "#a8cfbb", "#99e4c0"],
};

// Com a medalha original, o fundo é o `ink` dos stories, onde o metal e o
// esmalte têm contraste.
const ORIGINAL: [string, string, string] = ["#14070d", "#a6a2a3", "#ff6897"];

export function rewatchCardColors(id: ViewerProfileId, medal: RewatchMedal) {
  const [background, soft, accent] =
    medal === "original" ? ORIGINAL : SINGLE[id];
  return { background, soft, accent, foreground: "#fafafa" };
}
