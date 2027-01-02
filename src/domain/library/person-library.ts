import {
  LIBRARY_OVERVIEW_GROUP_SIZE,
  listPersonLibraryInputSchema,
} from "@/contracts/library";
import { CATALOG_LOCALE, type MediaType } from "../catalog/types";
import type { ProfileRepository } from "../profile/ports";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type { LibraryOverviewGroup } from "./browse-library";
import { sortOverviewGroups } from "./library-groups";
import type { LibraryStatus } from "./values";

// Biblioteca de outra pessoa (#119, épica #758). Título, situação e, nas
// séries, só a porcentagem de andamento (#761): nunca a contagem de episódios,
// datas nem quais episódios foram vistos. A nota só vem quando a pessoa
// deixou as notas visíveis, e só existe nota de filme (série tem nota por
// episódio, que não sai daqui). Ocultos nunca saem.
export type PersonLibraryItem = {
  titleId: string;
  mediaType: MediaType;
  status: LibraryStatus;
  title: string;
  posterPath: string | null;
  // Meias estrelas (1 a 10); nulo sem nota ou com as notas fechadas.
  halfStars: number | null;
  // 0 a 100, só em série (episódios regulares já lançados que a pessoa viu).
  progressPercent: number | null;
  // Série terminada ou cancelada (decide a cor da barra); falso em filme.
  seriesEnded: boolean;
};

// Posição da última linha recebida, para a página seguinte. Datas em texto,
// com microssegundos, para não pular nem repetir título.
export type PersonLibraryCursor = {
  sortAt: string;
  updatedAt: string;
  titleId: string;
};

export type PersonLibraryAccess = { canView: boolean; showRatings: boolean };

export interface PersonLibraryRepository {
  // O que quem está logado pode ver da biblioteca de `ownerId`
  // (`app.library_access`, migrations 0063 e 0066).
  getAccess(ownerId: string): Promise<PersonLibraryAccess>;

  // Total e primeiros títulos por tipo e situação (`app.library_of_overview`,
  // migration 0100); vazia quando não há permissão.
  overview(
    ownerId: string,
    locale: string,
    options: { mediaType?: MediaType; perGroup: number },
  ): Promise<LibraryOverviewGroup<PersonLibraryItem>[]>;

  // Uma página da biblioteca (`app.library_of_page`, migration 0100); vazia
  // quando não há permissão.
  page(
    ownerId: string,
    locale: string,
    options: {
      mediaType?: MediaType;
      status?: LibraryStatus;
      query?: string;
      limit: number;
      cursor?: PersonLibraryCursor;
    },
  ): Promise<{
    items: PersonLibraryItem[];
    last: PersonLibraryCursor | null;
    // Há mais títulos depois desta página (o repositório pede um a mais).
    hasMore: boolean;
  }>;
}

export type PersonLibraryDeps = {
  profiles: Pick<ProfileRepository, "findByHandle">;
  personLibrary: PersonLibraryRepository;
};

export type PersonLibraryPage =
  // Fechada: não diz o motivo (escolha, idade, perfil privado ou bloqueio).
  | { visible: false }
  | {
      visible: true;
      items: PersonLibraryItem[];
      // Cursor opaco da próxima página; nulo quando acabou.
      nextCursor: string | null;
      ratingsVisible: boolean;
    };

export type PersonLibraryOverview =
  | { visible: false }
  | { visible: true; groups: LibraryOverviewGroup<PersonLibraryItem>[] };

type PersonLibraryError = "INVALID_INPUT" | "PROFILE_NOT_FOUND";

export function encodeCursor(cursor: PersonLibraryCursor): string {
  return [cursor.sortAt, cursor.updatedAt, cursor.titleId].join("|");
}

const TIMESTAMP = /^(-infinity|\d{4}-\d{2}-\d{2}[ T][0-9:.+-]+)$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function decodeCursor(raw: string): PersonLibraryCursor | null {
  const [sortAt, updatedAt, titleId, ...extra] = raw.split("|");
  if (extra.length > 0 || !sortAt || !updatedAt || !titleId) return null;
  if (!TIMESTAMP.test(sortAt) || !TIMESTAMP.test(updatedAt)) return null;
  if (updatedAt === "-infinity" || !UUID.test(titleId)) return null;
  return { sortAt, updatedAt, titleId };
}

function visibleItems(items: PersonLibraryItem[], showRatings: boolean) {
  return showRatings ? items : items.map((i) => ({ ...i, halfStars: null }));
}

// Valida a entrada, acha o perfil e confere o acesso.
async function openPersonLibrary(deps: PersonLibraryDeps, input: unknown) {
  const parsed = listPersonLibraryInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Filtro inválido.");
  const {
    handle,
    mediaType,
    status,
    query,
    limit,
    cursor: rawCursor,
  } = parsed.data;
  let cursor: PersonLibraryCursor | undefined;
  if (rawCursor) {
    const decoded = decodeCursor(rawCursor);
    if (!decoded) return fail("INVALID_INPUT", "Cursor inválido.");
    cursor = decoded;
  }
  const profile = await deps.profiles.findByHandle(handle.trim().toLowerCase());
  if (!profile) return fail("PROFILE_NOT_FOUND", "Perfil não encontrado.");
  const access = await deps.personLibrary.getAccess(profile.id);
  if (!access.canView) return ok({ visible: false as const });
  return ok({
    visible: true as const,
    ownerId: profile.id,
    showRatings: access.showRatings,
    options: { mediaType, status, query, limit, cursor },
  });
}

export async function listPersonLibrary(
  deps: PersonLibraryDeps,
  _viewer: AuthenticatedUser,
  input: unknown,
): Promise<Result<PersonLibraryPage, PersonLibraryError>> {
  const opened = await openPersonLibrary(deps, input);
  if (!opened.ok) return opened;
  if (!opened.value.visible) return ok({ visible: false });
  const { ownerId, showRatings, options } = opened.value;
  const { items, last, hasMore } = await deps.personLibrary.page(
    ownerId,
    CATALOG_LOCALE,
    options,
  );
  return ok({
    visible: true,
    items: visibleItems(items, showRatings),
    // Só há cursor se existe mais um título depois da página (uma biblioteca
    // com exatamente uma página cheia não anuncia uma página vazia).
    nextCursor: last && hasMore ? encodeCursor(last) : null,
    ratingsVisible: showRatings,
  });
}

// A visão geral, com a mesma forma da própria Biblioteca. Como em cada página,
// o acesso é conferido de novo a cada pedido.
export async function getPersonLibraryOverview(
  deps: PersonLibraryDeps,
  _viewer: AuthenticatedUser,
  input: unknown,
  perGroup: number = LIBRARY_OVERVIEW_GROUP_SIZE,
): Promise<Result<PersonLibraryOverview, PersonLibraryError>> {
  const opened = await openPersonLibrary(deps, input);
  if (!opened.ok) return opened;
  if (!opened.value.visible) return ok({ visible: false });
  const { ownerId, showRatings, options } = opened.value;
  const groups = await deps.personLibrary.overview(ownerId, CATALOG_LOCALE, {
    mediaType: options.mediaType,
    perGroup,
  });
  return ok({
    visible: true,
    groups: sortOverviewGroups(groups).map((g) => ({
      ...g,
      items: visibleItems(g.items, showRatings),
    })),
  });
}
