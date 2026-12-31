import "server-only";
import { cacheLife } from "next/cache";
import { getDb } from "@/infra/db/client";
import {
  listPopularTitles,
  type PopularTitle,
} from "@/infra/db/popular-titles-repository";

// Folga para o filtro de tipo ainda ter itens (a tela mostra até 12).
const POPULAR_LIMIT = 30;

// Contagem igual para todo mundo, lida no máximo uma vez por hora. Falha (banco
// fora, ou função ainda não criada no deploy) não entra no cache: lança.
async function popularCached() {
  "use cache";
  cacheLife("hours");
  return listPopularTitles(getDb(), POPULAR_LIMIT);
}

export async function getPopularTitles(): Promise<PopularTitle[]> {
  try {
    return await popularCached();
  } catch (error) {
    console.error("Falha ao ler os populares no Flomo:", error);
    return [];
  }
}
