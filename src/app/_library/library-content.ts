import type { LibraryOverviewGroup } from "@/domain/library/browse-library";
import type { LibraryItem } from "@/domain/library/ports";
import { isOverview, type LibraryFilterState } from "./library-view";

// O que a tela da Biblioteca recebe do servidor: a visão geral ou um lote.
export type LibraryContent =
  | { kind: "overview"; groups: LibraryOverviewGroup[] }
  | { kind: "page"; items: LibraryItem[]; nextCursor: string | null };

export type LibraryRequest = {
  overview: boolean;
  mediaType?: "tv" | "movie";
  status?: LibraryFilterState["status"];
  hidden: boolean;
  cursor?: string;
};

export function libraryRequest(filters: LibraryFilterState): LibraryRequest {
  return {
    overview: isOverview(filters),
    mediaType: filters.type === "all" ? undefined : filters.type,
    status: filters.status,
    hidden: filters.view === "hidden",
  };
}

export function loadedCount(content: LibraryContent): number {
  return content.kind === "page" ? content.items.length : 0;
}

// Junta o lote novo ao que já está na tela, sem repetir título.
export function appendBatch(
  current: LibraryContent,
  next: LibraryContent,
): LibraryContent {
  if (current.kind !== "page" || next.kind !== "page") return next;
  const seen = new Set(current.items.map((i) => i.titleId));
  return {
    kind: "page",
    items: [
      ...current.items,
      ...next.items.filter((i) => !seen.has(i.titleId)),
    ],
    nextCursor: next.nextCursor,
  };
}

// O servidor mandou um primeiro lote novo (algo mudou): ele entra no topo e o
// restante já carregado segue na tela, para a posição não se perder enquanto a
// mesma quantidade é pedida de novo.
export function keepTail(
  previous: LibraryContent,
  first: LibraryContent,
): LibraryContent {
  if (first.kind !== "page" || previous.kind !== "page") return first;
  if (!first.nextCursor) return first;
  return {
    ...appendBatch(first, {
      ...previous,
      items: previous.items.slice(first.items.length),
    }),
    nextCursor: first.nextCursor,
  } as LibraryContent;
}
