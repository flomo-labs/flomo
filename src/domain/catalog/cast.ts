import { titleCastInputSchema } from "@/contracts/catalog";
import { fail, ok, type Result } from "../result";
import { CAST_TTL_MS, expiresAt, isExpired } from "./freshness";
import { CatalogUnavailableError, type CatalogDeps } from "./ports";
import { CATALOG_UNAVAILABLE_MESSAGE } from "./search-catalog";
import { singleFlight } from "./single-flight";
import type { CastMember, CatalogRef } from "./types";

export type CastErrorCode =
  | "INVALID_INPUT"
  | "TITLE_NOT_FOUND"
  | "CATALOG_UNAVAILABLE";

function cacheKey(
  ref: CatalogRef,
  episode?: { seasonNumber: number; episodeNumber: number },
) {
  const base = `cast2:${ref.mediaType}/${ref.externalId}`;
  return episode
    ? `${base}/s${episode.seasonNumber}e${episode.episodeNumber}`
    : base;
}

// Elenco de um título ou, com temporada e episódio, o elenco fixo da série
// mais os convidados do episódio. Mesma regra do "onde assistir": responde do
// cache; vencido, responde com ele e atualiza em segundo plano. Só funciona
// para título já gravado (o uuid vem da página do título). Sem tabela nova:
// usa o cache de respostas do provedor.
export async function getCast(
  deps: CatalogDeps,
  input: unknown,
): Promise<Result<CastMember[], CastErrorCode>> {
  const parsed = titleCastInputSchema.safeParse(input);
  if (!parsed.success) {
    return fail("INVALID_INPUT", parsed.error.issues[0].message);
  }
  const saved = await deps.store.readTitle(parsed.data.titleId, "pt-BR");
  if (!saved) return fail("TITLE_NOT_FOUND", "Título não encontrado.");
  const { ref } = saved.value;
  const { seasonNumber, episodeNumber } = parsed.data;
  const episode =
    ref.mediaType === "tv" &&
    seasonNumber !== undefined &&
    episodeNumber !== undefined
      ? { seasonNumber, episodeNumber }
      : undefined;
  const key = cacheKey(ref, episode);

  const fetchAndStore = (kept?: CastMember[]) =>
    singleFlight(key, async () => {
      const result = await deps.provider.fetchCast(ref, episode);
      const value = result ?? kept;
      if (value) {
        await deps.store.writeCast(
          key,
          value,
          expiresAt(deps.now(), CAST_TTL_MS),
        );
      }
      return result;
    });

  const cached = await deps.store.readCast(key);
  if (cached) {
    if (isExpired(cached.expiresAt, deps.now())) {
      deps.background(() => fetchAndStore(cached.value));
    }
    return ok(cached.value);
  }

  try {
    const result = await fetchAndStore();
    return result
      ? ok(result)
      : fail("TITLE_NOT_FOUND", "Título não encontrado.");
  } catch (error) {
    if (error instanceof CatalogUnavailableError) {
      return fail("CATALOG_UNAVAILABLE", CATALOG_UNAVAILABLE_MESSAGE);
    }
    throw error;
  }
}
