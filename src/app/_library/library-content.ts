import type { LibraryOverviewGroup } from "@/domain/library/browse-library";
import type { LibraryItem } from "@/domain/library/ports";
import { isOverview, type LibraryFilterState } from "./library-view";

// O que a tela da Biblioteca recebe do servidor: a visão geral ou um lote.
// `closed`: a biblioteca de outra pessoa deixou de estar visível.
export type LibraryContent<I = LibraryItem> =
  | { kind: "overview"; groups: LibraryOverviewGroup<I>[] }
  | { kind: "page"; items: I[]; nextCursor: string | null }
  | { kind: "closed" };

type Titled = { titleId: string };

export type LibraryContentResult<I = LibraryItem> =
  | { ok: true; content: LibraryContent<I> }
  | { ok: false; code: "UNAUTHENTICATED" | "UNAVAILABLE" };

export type LibraryRequest = {
  overview: boolean;
  mediaType?: "tv" | "movie";
  status?: LibraryFilterState["status"];
  query?: string;
  hidden: boolean;
  cursor?: string;
};

export function libraryRequest(filters: LibraryFilterState): LibraryRequest {
  return {
    overview: isOverview(filters),
    mediaType: filters.type === "all" ? undefined : filters.type,
    status: filters.status,
    query: filters.query,
    hidden: filters.view === "hidden",
  };
}

export function loadedCount<I>(content: LibraryContent<I>): number {
  return content.kind === "page" ? content.items.length : 0;
}

// Junta o lote novo ao que já está na tela, sem repetir título.
export function appendBatch<I extends Titled>(
  current: LibraryContent<I>,
  next: LibraryContent<I>,
): LibraryContent<I> {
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
export function keepTail<I extends Titled>(
  previous: LibraryContent<I>,
  first: LibraryContent<I>,
): LibraryContent<I> {
  if (first.kind !== "page" || previous.kind !== "page") return first;
  if (!first.nextCursor) return first;
  return {
    ...appendBatch(first, {
      ...previous,
      items: previous.items.slice(first.items.length),
    }),
    nextCursor: first.nextCursor,
  } as LibraryContent<I>;
}
