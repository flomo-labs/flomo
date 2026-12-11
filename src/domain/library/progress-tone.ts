import type { LibraryStatus } from "./values";

// Cor da barra de andamento de uma série, por situação (#761):
// assistindo (e quero ver) = marca; assistida e em dia = verde; assistida e a
// série terminou ou foi cancelada = azul (concluída); pausada = laranja;
// abandonada = vermelho.
export type ProgressTone =
  | "watching"
  | "upToDate"
  | "completed"
  | "paused"
  | "dropped";

export function progressTone(
  status: LibraryStatus,
  seriesEnded: boolean,
): ProgressTone {
  switch (status) {
    case "watched":
      return seriesEnded ? "completed" : "upToDate";
    case "paused":
      return "paused";
    case "dropped":
      return "dropped";
    default:
      return "watching";
  }
}
