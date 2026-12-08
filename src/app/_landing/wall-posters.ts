import { connection } from "next/server";
import { listShelfCached } from "@/app/_catalog/cached-shelf";

const WALL_SIZE = 25;

// Pôsteres das duas listas que o Descobrir já carrega (em alta e nos cinemas),
// alternados e sem repetir. Sem pôsteres suficientes (TMDB fora do ar, por
// exemplo) devolve `null` e quem usa fica sem o mosaico. Usado pela landing e
// pelo fundo das telas de conta: a mesma lista (cacheada) e os mesmos
// endereços de imagem, então o navegador reaproveita o que já baixou.
export async function loadWallPosters(): Promise<string[] | null> {
  await connection();
  const shelves = await Promise.allSettled([
    listShelfCached({ kind: "trending" }),
    listShelfCached({ kind: "now_playing" }),
  ]);
  const lists = shelves.map((shelf) => {
    if (shelf.status === "fulfilled") return shelf.value.value;
    console.error("Falha ao carregar os pôsteres da landing:", shelf.reason);
    return [];
  });
  const posters = interleave(lists)
    .map((item) => item.posterPath)
    .filter((path): path is string => path !== null)
    .filter((path, i, all) => all.indexOf(path) === i)
    .slice(0, WALL_SIZE);
  return posters.length < 8 ? null : posters;
}

function interleave<T>(lists: T[][]): T[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  return Array.from({ length: longest }, (_, i) =>
    lists.flatMap((list) => (i < list.length ? [list[i]] : [])),
  ).flat();
}
