import { IMPORT_MAX_EXTRA_WATCHES, type ImportWatch } from "@/contracts/import";
import { dedupe } from "./normalize";

// Vezes assistidas de um mesmo item do arquivo (#1002).

export const UNDATED_WATCH: ImportWatch = {
  watchedAt: null,
  precision: "unknown",
};

type Watched = ImportWatch & {
  halfStars: number | null;
  extraWatches?: ImportWatch[];
};

export const watchesOf = (item: Watched): ImportWatch[] => [
  { watchedAt: item.watchedAt, precision: item.precision },
  ...(item.extraWatches ?? []),
];

// Da mais antiga para a mais recente, com as sem data no fim.
const byDate = (a: ImportWatch, b: ImportWatch) => {
  if (a.watchedAt === b.watchedAt) return 0;
  if (a.watchedAt === null) return 1;
  if (b.watchedAt === null) return -1;
  return a.watchedAt < b.watchedAt ? -1 : 1;
};

// O item com essas vezes: a primeira (a mais antiga com data) nos campos do
// item e as demais em `extraWatches`.
export function withWatches<T extends Watched>(
  item: T,
  watches: readonly ImportWatch[],
): T {
  const [first, ...rest] = [...watches].sort(byDate);
  const out: T = {
    ...item,
    watchedAt: first.watchedAt,
    precision: first.precision,
  };
  delete out.extraWatches;
  if (rest.length > 0) {
    // Acima do limite saem antes as sem data, depois as mais antigas.
    const dated = rest
      .filter((w) => w.watchedAt !== null)
      .slice(-IMPORT_MAX_EXTRA_WATCHES);
    const undated = rest.filter((w) => w.watchedAt === null);
    out.extraWatches = [...dated, ...undated].slice(
      0,
      IMPORT_MAX_EXTRA_WATCHES,
    );
  }
  return out;
}

// Linha repetida do mesmo item no arquivo: vale uma, com a data mais antiga e
// as repetições da linha que tem mais.
export function mergeRows<T extends Watched>(
  items: T[],
  key: (item: T) => string,
): T[] {
  const repeats = new Map<string, ImportWatch[]>();
  for (const item of items) {
    const extra = item.extraWatches ?? [];
    if (extra.length > (repeats.get(key(item))?.length ?? 0)) {
      repeats.set(key(item), extra);
    }
  }
  return dedupe(items, key).map((item) =>
    withWatches(item, [watchesOf(item)[0], ...(repeats.get(key(item)) ?? [])]),
  );
}

// Junta num item só as linhas que sobraram por vez assistida (depois da regra
// de pico, que conta cada uma).
export function groupWatches<T extends Watched>(
  items: readonly T[],
  key: (item: T) => string,
): T[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = groups.get(k);
    if (list) list.push(item);
    else groups.set(k, [item]);
  }
  return [...groups.values()].map((list) =>
    withWatches(
      {
        ...list[0],
        halfStars: list.find((i) => i.halfStars !== null)?.halfStars ?? null,
      },
      list.flatMap(watchesOf),
    ),
  );
}

// Uma linha por vez assistida, para a regra de pico.
export function splitWatches<T extends Watched>(items: readonly T[]): T[] {
  return items.flatMap((item) =>
    watchesOf(item).map((w) => {
      const one: T = { ...item, ...w };
      delete one.extraWatches;
      return one;
    }),
  );
}
