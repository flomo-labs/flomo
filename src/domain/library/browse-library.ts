import {
  LIBRARY_OVERVIEW_GROUP_SIZE,
  libraryOverviewInputSchema,
  libraryPageInputSchema,
} from "@/contracts/library";
import {
  CATALOG_COUNTRY,
  CATALOG_LOCALE,
  type MediaType,
} from "../catalog/types";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import { GROUP_ORDER } from "./library-groups";
// O cursor é o mesmo da biblioteca de outra pessoa: as duas listas seguem a
// ordem da Biblioteca.
import {
  decodeCursor,
  encodeCursor,
  type PersonLibraryCursor as LibraryCursor,
} from "./person-library";
import type { LibraryItem } from "./ports";
import type { LibraryStatus } from "./values";
import { todayIn } from "./watch-date";

// Uma situação de um tipo na visão geral: quantos títulos há e os primeiros.
export type LibraryOverviewGroup = {
  mediaType: MediaType;
  status: LibraryStatus;
  total: number;
  items: LibraryItem[];
};

// Leituras em partes da própria Biblioteca (#1050). A ordem é a da Biblioteca.
export interface LibraryBrowseRepository {
  // Uma entrada por tipo e situação que tenha título, sem os ocultos.
  overview(
    userId: string,
    locale: string,
    today: string,
    options: { mediaType?: MediaType; perGroup: number },
  ): Promise<LibraryOverviewGroup[]>;

  page(
    userId: string,
    locale: string,
    today: string,
    options: {
      mediaType?: MediaType;
      status?: LibraryStatus;
      hidden: boolean;
      query?: string;
      limit: number;
      cursor?: LibraryCursor;
    },
  ): Promise<{
    items: LibraryItem[];
    last: LibraryCursor | null;
    hasMore: boolean;
  }>;
}

export type LibraryBrowseDeps = {
  libraryBrowse: LibraryBrowseRepository;
  now: () => Date;
};

// Séries antes de filmes e, em cada tipo, as situações na ordem da Biblioteca.
function position(group: LibraryOverviewGroup) {
  return (
    (group.mediaType === "tv" ? 0 : GROUP_ORDER.length) +
    GROUP_ORDER.indexOf(group.status)
  );
}

export async function getLibraryOverview(
  deps: LibraryBrowseDeps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<Result<LibraryOverviewGroup[], "INVALID_INPUT">> {
  const parsed = libraryOverviewInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Filtro inválido.");
  const groups = await deps.libraryBrowse.overview(
    user.id,
    CATALOG_LOCALE,
    todayIn(CATALOG_COUNTRY, deps.now()),
    {
      mediaType: parsed.data.mediaType,
      perGroup: LIBRARY_OVERVIEW_GROUP_SIZE,
    },
  );
  return ok([...groups].sort((a, b) => position(a) - position(b)));
}

export async function listLibraryPage(
  deps: LibraryBrowseDeps,
  user: AuthenticatedUser,
  input: unknown,
): Promise<
  Result<{ items: LibraryItem[]; nextCursor: string | null }, "INVALID_INPUT">
> {
  const parsed = libraryPageInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Filtro inválido.");
  const { cursor: rawCursor, ...options } = parsed.data;
  let cursor: LibraryCursor | undefined;
  if (rawCursor) {
    const decoded = decodeCursor(rawCursor);
    if (!decoded) return fail("INVALID_INPUT", "Cursor inválido.");
    cursor = decoded;
  }
  const { items, last, hasMore } = await deps.libraryBrowse.page(
    user.id,
    CATALOG_LOCALE,
    todayIn(CATALOG_COUNTRY, deps.now()),
    { ...options, cursor },
  );
  return ok({
    items,
    nextCursor: last && hasMore ? encodeCursor(last) : null,
  });
}
