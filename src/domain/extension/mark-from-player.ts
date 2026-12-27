import {
  extensionWatchedInputSchema,
  type ExtensionWatchedInput,
} from "@/contracts/extension";
import { CatalogUnavailableError, type CatalogDeps } from "../catalog/ports";
import { CATALOG_UNAVAILABLE_MESSAGE } from "../catalog/search-catalog";
import {
  ensureTitleByRef,
  getTitleByRef,
  refreshTitle,
} from "../catalog/titles";
import { CATALOG_LOCALE, type CatalogRef } from "../catalog/types";
import { normalizeTitle } from "../import/match";
import {
  markEpisodeWatched,
  markMovieWatched,
  type MarkWatchedErrorCode,
} from "../library/mark-watched";
import type { LibraryRepository } from "../library/ports";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";

// Marcar como assistido o que o player de um serviço de streaming mostra
// (#225). A correspondência é conservadora, como na importação: com mais de um
// título de mesmo nome, nada é marcado e a pessoa escolhe.

export const MAX_CANDIDATES = 5;

export type ExtensionCandidate = {
  ref: CatalogRef;
  title: string;
  originalTitle: string;
  year: number | null;
  posterPath: string | null;
  // Só nos filmes, quando o pedido traz a duração.
  runtime: number | null;
};

export type MarkFromPlayerResult =
  | { status: "marked" | "already_marked"; ref: CatalogRef; titleId: string }
  | { status: "ambiguous"; candidates: ExtensionCandidate[] };

export type MarkFromPlayerErrorCode =
  MarkWatchedErrorCode | "NO_MATCH" | "CATALOG_UNAVAILABLE";

export type MarkFromPlayerDeps = {
  catalog: CatalogDeps;
  // Uma transação com o RLS do dono do token. A busca no catálogo fica fora.
  inLibrary<T>(fn: (library: LibraryRepository) => Promise<T>): Promise<T>;
  now: () => Date;
};

const yearOf = (date: string | null) =>
  date && /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : null;

async function sameNameTitles(
  catalog: CatalogDeps,
  input: ExtensionWatchedInput,
): Promise<ExtensionCandidate[]> {
  const page = await catalog.provider.search(
    input.title,
    1,
    CATALOG_LOCALE,
    input.mediaType,
  );
  const wanted = normalizeTitle(input.title);
  return page.items
    .filter(
      (c) =>
        normalizeTitle(c.title) === wanted ||
        normalizeTitle(c.originalTitle) === wanted,
    )
    .filter((c) => !input.year || yearOf(c.releaseDate) === input.year)
    .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
    .slice(0, MAX_CANDIDATES)
    .map((c) => ({
      ref: c.ref,
      title: c.title,
      originalTitle: c.originalTitle,
      year: yearOf(c.releaseDate),
      posterPath: c.posterPath,
      runtime: null,
    }));
}

// Filmes de mesmo nome, do tempo mais próximo ao do vídeo para o mais
// distante. Só ordena a pergunta: a duração nunca escolhe sozinha.
async function byDuration(
  catalog: CatalogDeps,
  candidates: ExtensionCandidate[],
  seconds: number,
): Promise<ExtensionCandidate[]> {
  const timed = await Promise.all(
    candidates.map(async (c) => {
      const title = await getTitleByRef(catalog, c.ref);
      return { ...c, runtime: title.ok ? title.value.runtime : null };
    }),
  );
  const distance = (c: ExtensionCandidate) =>
    c.runtime ? Math.abs(c.runtime * 60 - seconds) : Infinity;
  return timed.sort((a, b) => distance(a) - distance(b));
}

// O episódio no catálogo. Se não está lá, pode ter saído depois da última
// atualização do título, que então é refeita uma vez.
async function findEpisodeId(
  catalog: CatalogDeps,
  ref: CatalogRef,
  titleId: string,
  season: number,
  number: number,
): Promise<string | null> {
  const read = async () =>
    (await catalog.store.readEpisodes(titleId, season))?.find(
      (e) => e.episodeNumber === number,
    )?.id ?? null;
  const found = await read();
  if (found) return found;
  await refreshTitle(catalog, ref);
  return read();
}

export async function markFromPlayer(
  deps: MarkFromPlayerDeps,
  user: AuthenticatedUser,
  body: unknown,
): Promise<Result<MarkFromPlayerResult, MarkFromPlayerErrorCode>> {
  const parsed = extensionWatchedInputSchema.safeParse(body);
  if (!parsed.success) return fail("INVALID_INPUT", "Dados inválidos.");
  const input = parsed.data;
  const { catalog } = deps;

  try {
    let ref: CatalogRef | undefined = input.ref;
    if (!ref) {
      const found = await sameNameTitles(catalog, input);
      if (found.length === 0) {
        return fail("NO_MATCH", "Título não encontrado no catálogo.");
      }
      if (found.length > 1) {
        const candidates =
          input.mediaType === "movie" && input.durationSeconds
            ? await byDuration(catalog, found, input.durationSeconds)
            : found;
        return ok({ status: "ambiguous" as const, candidates });
      }
      ref = found[0].ref;
    }

    const title = await ensureTitleByRef(catalog, ref);
    if (!title.ok) {
      return title.error.code === "CATALOG_UNAVAILABLE"
        ? fail("CATALOG_UNAVAILABLE", CATALOG_UNAVAILABLE_MESSAGE)
        : fail("TITLE_NOT_FOUND", title.error.message);
    }
    const titleId = title.value;

    let episodeId: string | null = null;
    if (input.mediaType === "tv") {
      episodeId = await findEpisodeId(
        catalog,
        ref,
        titleId,
        input.season!,
        input.episode!,
      );
      if (!episodeId) {
        return fail("EPISODE_NOT_FOUND", "Episódio não encontrado.");
      }
    }

    const marked = await deps.inLibrary((library) => {
      const libraryDeps = { library, now: deps.now };
      return episodeId
        ? markEpisodeWatched(libraryDeps, user, { episodeId })
        : markMovieWatched(libraryDeps, user, { titleId });
    });
    if (!marked.ok) return marked;
    return ok({
      status: marked.value.marked ? "marked" : "already_marked",
      ref,
      titleId,
    });
  } catch (error) {
    if (error instanceof CatalogUnavailableError) {
      return fail("CATALOG_UNAVAILABLE", CATALOG_UNAVAILABLE_MESSAGE);
    }
    throw error;
  }
}
