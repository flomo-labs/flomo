import {
  catalogRefSchema,
  seasonEpisodesInputSchema,
  titleIdSchema,
} from "@/contracts/catalog";
import { fail, ok, type Result } from "../result";
import {
  expiresAt,
  isExpired,
  MISSING_TITLE_RETRY_MS,
  titleTtlMs,
} from "./freshness";
import { CatalogUnavailableError, type CatalogDeps } from "./ports";
import { CATALOG_UNAVAILABLE_MESSAGE } from "./search-catalog";
import { singleFlight } from "./single-flight";
import {
  CATALOG_LOCALE,
  type CatalogEpisode,
  type CatalogRef,
  type CatalogTitle,
} from "./types";

export type TitleErrorCode =
  | "INVALID_INPUT"
  | "TITLE_NOT_FOUND"
  | "CATALOG_UNAVAILABLE";

const NOT_FOUND_MESSAGE = "Título não encontrado.";

// Busca o título no provedor e grava no banco. Devolve o uuid, ou `null` se
// o provedor não conhece o título.
export function refreshTitle(deps: CatalogDeps, ref: CatalogRef) {
  return singleFlight(`title:${ref.mediaType}:${ref.externalId}`, async () => {
    const title = await deps.provider.fetchTitle(ref, CATALOG_LOCALE);
    if (!title) {
      await deps.store.postponeTitle(
        ref,
        expiresAt(deps.now(), MISSING_TITLE_RETRY_MS),
      );
      return null;
    }
    return deps.store.writeTitle(
      title,
      expiresAt(deps.now(), titleTtlMs(title)),
    );
  });
}

async function readOrRefreshInBackground(
  deps: CatalogDeps,
  id: string,
): Promise<CatalogTitle | null> {
  const cached = await deps.store.readTitle(id, CATALOG_LOCALE);
  if (!cached) return null;
  if (isExpired(cached.expiresAt, deps.now())) {
    const { ref } = cached.value;
    deps.background(() => refreshTitle(deps, ref));
  }
  return cached.value.title;
}

// Título pelo uuid do Flomo (página de título, biblioteca).
export async function getTitle(
  deps: CatalogDeps,
  input: unknown,
): Promise<Result<CatalogTitle, TitleErrorCode>> {
  const parsed = titleIdSchema.safeParse(input);
  if (!parsed.success) {
    return fail("INVALID_INPUT", parsed.error.issues[0].message);
  }
  const title = await readOrRefreshInBackground(deps, parsed.data.titleId);
  return title ? ok(title) : fail("TITLE_NOT_FOUND", NOT_FOUND_MESSAGE);
}

// Garante o título da referência do provedor no banco e devolve o uuid dele:
// usa o que já existe; senão traz do provedor e grava (as chamadas
// simultâneas da mesma referência dividem uma busca só).
export async function ensureTitleByRef(
  deps: CatalogDeps,
  input: unknown,
): Promise<Result<string, TitleErrorCode>> {
  const parsed = catalogRefSchema.safeParse(input);
  if (!parsed.success) {
    return fail("INVALID_INPUT", parsed.error.issues[0].message);
  }
  const ref = parsed.data;

  const existing = (await deps.store.findTitleByRef(ref))?.id ?? null;
  if (existing) return ok(existing);
  try {
    const id = await refreshTitle(deps, ref);
    return id ? ok(id) : fail("TITLE_NOT_FOUND", NOT_FOUND_MESSAGE);
  } catch (error) {
    if (error instanceof CatalogUnavailableError) {
      return fail("CATALOG_UNAVAILABLE", CATALOG_UNAVAILABLE_MESSAGE);
    }
    throw error;
  }
}

// Título pela referência do provedor (resultado de busca ainda sem uuid):
// usa o banco quando já existe; senão traz do provedor e grava.
export async function getTitleByRef(
  deps: CatalogDeps,
  input: unknown,
): Promise<Result<CatalogTitle, TitleErrorCode>> {
  const ensured = await ensureTitleByRef(deps, input);
  if (!ensured.ok) return ensured;
  const title = await readOrRefreshInBackground(deps, ensured.value);
  return title ? ok(title) : fail("TITLE_NOT_FOUND", NOT_FOUND_MESSAGE);
}

// Episódios de todas as temporadas de uma vez (uma leitura no banco). A página
// do título usa esta, em vez de uma leitura por temporada, para não abrir
// dezenas de consultas simultâneas em séries longas.
export async function listTitleEpisodes(
  deps: CatalogDeps,
  input: unknown,
): Promise<Result<Record<number, CatalogEpisode[]>, TitleErrorCode>> {
  const parsed = titleIdSchema.safeParse(input);
  if (!parsed.success) {
    return fail("INVALID_INPUT", parsed.error.issues[0].message);
  }
  const bySeason = await deps.store.readTitleEpisodes(parsed.data.titleId);
  return bySeason ? ok(bySeason) : fail("TITLE_NOT_FOUND", NOT_FOUND_MESSAGE);
}

// Episódios de uma temporada, lidos do banco (o título inteiro, com todas as
// temporadas, é gravado quando é trazido do provedor).
export async function listSeasonEpisodes(
  deps: CatalogDeps,
  input: unknown,
): Promise<Result<CatalogEpisode[], TitleErrorCode>> {
  const parsed = seasonEpisodesInputSchema.safeParse(input);
  if (!parsed.success) {
    return fail("INVALID_INPUT", parsed.error.issues[0].message);
  }
  const episodes = await deps.store.readEpisodes(
    parsed.data.titleId,
    parsed.data.seasonNumber,
  );
  return episodes
    ? ok(episodes)
    : fail("TITLE_NOT_FOUND", "Temporada não encontrada.");
}
