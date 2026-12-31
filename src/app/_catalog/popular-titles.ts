import "server-only";
import { cacheLife } from "next/cache";
import type { CatalogShelfTitle } from "@/domain/catalog/types";
import { getDb } from "@/infra/db/client";
import {
  featureOpenToAll,
  listAlsoWatched,
  listPopularTitles,
} from "@/infra/db/popular-titles-repository";
import { getCurrentUser } from "../_auth/session";
import { featureEnabled } from "../_early-access/feature";

// Folga para o filtro de tipo e o corte pessoal ainda deixarem itens (a tela
// mostra até 12).
const AGGREGATE_LIMIT = 30;

export const EXPLORE_FEATURE = "explorar";

// As listas do Explorar aparecem para esta requisição? Quem entrou segue o
// acesso antecipado, e visitante só vê depois de liberado para todos.
export async function exploreEnabled(): Promise<boolean> {
  try {
    if (await getCurrentUser()) return await featureEnabled(EXPLORE_FEATURE);
    return await featureOpenToAll(getDb(), EXPLORE_FEATURE);
  } catch (error) {
    console.error("Falha ao conferir a chave do Explorar:", error);
    return false;
  }
}

// Contagens iguais para todo mundo, lidas no máximo uma vez por hora. Falha
// (banco fora, ou função ainda não criada no deploy) não entra no cache: lança.
async function popularCached() {
  "use cache";
  cacheLife("hours");
  return listPopularTitles(getDb(), AGGREGATE_LIMIT);
}

async function alsoWatchedCached(titleId: string) {
  "use cache";
  cacheLife("hours");
  return listAlsoWatched(getDb(), titleId, AGGREGATE_LIMIT);
}

export async function getPopularTitles(): Promise<CatalogShelfTitle[]> {
  try {
    return await popularCached();
  } catch (error) {
    console.error("Falha ao ler os populares no Flomo:", error);
    return [];
  }
}

export function getAlsoWatched(titleId: string) {
  return alsoWatchedCached(titleId);
}
