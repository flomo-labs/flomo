import type { LibraryStatus } from "./values";

// Cor da barra de andamento de uma série, por situação (#761):
// assistindo (e quero ver) = marca; em dia (todos os episódios lançados
// vistos, ou marcada como assistida) = verde, ou azul (concluída) se a série
// terminou ou foi cancelada; pausada = laranja;
// abandonada = vermelho.
export type ProgressTone =
  "watching" | "upToDate" | "completed" | "paused" | "dropped";

export function progressTone(
  status: LibraryStatus,
  seriesEnded: boolean,
  // Todos os episódios já lançados foram vistos. Uma série em exibição continua
  // em "Assistindo" (a situação não muda sozinha), mas a barra mostra em dia.
  caughtUp: boolean,
): ProgressTone {
  const finished: ProgressTone = seriesEnded ? "completed" : "upToDate";
  switch (status) {
    case "watched":
      return finished;
    case "paused":
      return "paused";
    case "dropped":
      return "dropped";
    default:
      return caughtUp ? finished : "watching";
  }
}
