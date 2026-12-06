import type {
  ImportEpisodeItem,
  ImportItem,
  ImportMovieItem,
  ImportSeriesItem,
} from "@/contracts/import";
import { parseCsv } from "./csv";
import {
  applyPeakPolicy,
  dayBucket,
  EPISODE_PEAK_PER_MINUTE,
  MOVIE_PEAK_PER_DAY,
  minuteBucket,
  toIsoUtc,
} from "./dates";

// TV Time, formato 3 (ferramenta de terceiros): `shows.json`, `movies.json` e
// `activity_history.csv`. Parser puro: recebe o texto dos arquivos, devolve
// itens normalizados. Nunca lê nome de pessoa, e-mail, favoritos nem listas.

export type ParseFormat3Input = {
  showsJson?: string;
  moviesJson?: string;
  activityCsv?: string;
  now: Date;
};

export type ParseStats = {
  seriesSkipped: number;
  episodesSkipped: number;
  moviesSkipped: number;
};

// Limites do contrato (src/contracts/import.ts): fora deles o item é pulado.
export const MAX_ID = 2_000_000_000;
export const MAX_SEASON = 1000;
export const MAX_EPISODE = 100_000;

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);

// Arquivo que não é JSON (cortado ou corrompido).
export class ImportFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportFileError";
  }
}

function asList(json: string): Obj[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new ImportFileError("Arquivo JSON inválido.");
  }
  const list = Array.isArray(data)
    ? data
    : isObj(data)
      ? (Object.values(data).find(Array.isArray) ?? [])
      : [];
  return (list as unknown[]).filter(isObj);
}

export function posInt(v: unknown): number | null {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n > 0 && n <= MAX_ID
    ? n
    : null;
}

export function nonNegInt(v: unknown, max: number): number | null {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= max
    ? n
    : null;
}

// `-1`, vazio e formatos estranhos viram ausente.
function imdbId(v: unknown): string | null {
  return typeof v === "string" && /^tt[0-9]{5,10}$/.test(v.trim())
    ? v.trim()
    : null;
}

export function title(v: unknown): string | null {
  return typeof v === "string" && v.trim() !== ""
    ? v.trim().slice(0, 300)
    : null;
}

// Nota do TV Time de 1 a 10: a mesma escala de meias estrelas do Flomo
// (10 = 5 estrelas). Fora disso, sem nota.
export function ratingToHalfStars(v: unknown): number | null {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  const r = Math.round(n);
  return r >= 1 && r <= 10 ? r : null;
}

// Estado da série: `watch_later` vira Pausado, `stopped` Abandonado,
// `not_started_yet` Quero ver. Os demais não mudam o estado.
export function mapSeriesStatus(
  status: unknown,
  watchlisted: boolean,
): ImportSeriesItem["state"] {
  if (status === "stopped") return "dropped";
  if (status === "watch_later") return "paused";
  if (status === "not_started_yet" || status === "towatch") return "watchlist";
  // Vontade de ver só vale quando o arquivo não traz outro estado.
  if (watchlisted && (status === undefined || status === null || status === ""))
    return "watchlist";
  return null;
}

const TRUE_VALUES = new Set(["true", "1", "yes"]);
const truthy = (v: unknown) =>
  v === true || (typeof v === "string" && TRUE_VALUES.has(v.toLowerCase()));

type Activity = {
  movieRating: Map<string, number>;
  movieWatchlist: Set<string>;
  episodeRating: Map<number, number>;
  showWatchlist: Set<number>;
};

// Todas as chaves que identificam o filme: o CSV e o JSON podem trazer ids
// diferentes do mesmo filme.
const movieKeys = (imdb: string | null, tvdb: number | null, t: string) => [
  ...(imdb ? [`i:${imdb}`] : []),
  ...(tvdb ? [`t:${tvdb}`] : []),
  `n:${t.toLowerCase()}`,
];

function readActivity(csv: string | undefined): Activity {
  const a: Activity = {
    movieRating: new Map(),
    movieWatchlist: new Set(),
    episodeRating: new Map(),
    showWatchlist: new Set(),
  };
  if (!csv) return a;
  for (const row of parseCsv(csv)) {
    const type = (row.type ?? "").toLowerCase();
    const tvdb = posInt(row.tvdb_id);
    const imdb = imdbId(row.imdb_id);
    const t = title(row.title) ?? "";
    const rating = ratingToHalfStars(row.rating);
    if (type === "movie") {
      for (const key of movieKeys(imdb, tvdb, t)) {
        if (rating) a.movieRating.set(key, rating);
        if (truthy(row.is_watchlisted)) a.movieWatchlist.add(key);
      }
    } else if (type === "episode") {
      if (tvdb && rating) a.episodeRating.set(tvdb, rating);
    } else if (type === "show" || type === "series") {
      if (tvdb && truthy(row.is_watchlisted)) a.showWatchlist.add(tvdb);
    }
  }
  return a;
}

export function dedupe<T extends { watchedAt: string | null }>(
  items: T[],
  key: (item: T) => string,
): T[] {
  const best = new Map<string, T>();
  for (const it of items) {
    const k = key(it);
    const cur = best.get(k);
    if (
      !cur ||
      (it.watchedAt && (!cur.watchedAt || it.watchedAt < cur.watchedAt))
    ) {
      best.set(k, it);
    }
  }
  return [...best.values()];
}

export function parseTvTimeFormat3(input: ParseFormat3Input): {
  items: ImportItem[];
  stats: ParseStats;
} {
  const stats: ParseStats = {
    seriesSkipped: 0,
    episodesSkipped: 0,
    moviesSkipped: 0,
  };
  const activity = readActivity(input.activityCsv);
  const series: ImportSeriesItem[] = [];
  let episodes: ImportEpisodeItem[] = [];
  let movies: ImportMovieItem[] = [];

  if (input.showsJson) {
    for (const show of asList(input.showsJson)) {
      const ids = isObj(show.id) ? show.id : {};
      const tvdb = posInt(ids.tvdb);
      const name = title(show.title);
      if (!tvdb || !name) {
        stats.seriesSkipped++;
        continue;
      }
      const state = mapSeriesStatus(
        show.status,
        activity.showWatchlist.has(tvdb) || truthy(show.is_watchlisted),
      );
      series.push({ kind: "series", tvdb, title: name, state });

      const seasons = Array.isArray(show.seasons) ? show.seasons : [];
      for (const season of seasons.filter(isObj)) {
        const sn = nonNegInt(season.number, MAX_SEASON);
        const eps = Array.isArray(season.episodes) ? season.episodes : [];
        for (const ep of eps.filter(isObj)) {
          if (!truthy(ep.is_watched)) continue;
          const en = nonNegInt(ep.number, MAX_EPISODE);
          if (sn === null || en === null) {
            stats.episodesSkipped++;
            continue;
          }
          const epIds = isObj(ep.id) ? ep.id : {};
          const epTvdb = posInt(epIds.tvdb);
          const watchedAt = toIsoUtc(ep.watched_at, input.now);
          episodes.push({
            kind: "episode",
            seriesTvdb: tvdb,
            seriesTitle: name,
            episodeTvdb: epTvdb,
            season: sn,
            number: en,
            watchedAt,
            precision: watchedAt ? "exact" : "unknown",
            halfStars: epTvdb
              ? (activity.episodeRating.get(epTvdb) ?? null)
              : null,
          });
        }
      }
    }
  }

  if (input.moviesJson) {
    for (const m of asList(input.moviesJson)) {
      const ids = isObj(m.id) ? m.id : {};
      const imdb = imdbId(ids.imdb);
      const tvdb = posInt(ids.tvdb);
      const name = title(m.title);
      if (!name) {
        stats.moviesSkipped++;
        continue;
      }
      const keys = movieKeys(imdb, tvdb, name);
      const watched = truthy(m.is_watched);
      const watchedAt = watched ? toIsoUtc(m.watched_at, input.now) : null;
      const year = posInt(m.year);
      movies.push({
        kind: "movie",
        imdb,
        tvdb,
        title: name,
        year: year && year >= 1870 && year <= 2200 ? year : null,
        releaseYear: null,
        watched,
        watchlist:
          !watched &&
          (keys.some((k) => activity.movieWatchlist.has(k)) ||
            truthy(m.is_watchlisted)),
        watchedAt,
        precision: watchedAt ? "exact" : "unknown",
        halfStars: watched
          ? (ratingToHalfStars(m.rating) ??
            keys.map((k) => activity.movieRating.get(k)).find((r) => r) ??
            null)
          : null,
      });
    }
    // Nada a guardar: nem visto nem na lista de vontade de ver.
    movies = movies.filter((m) => m.watched || m.watchlist);
  }

  // Reassistido é um registro só: repetido, fica o de data mais antiga.
  episodes = dedupe(episodes, (e) => `${e.seriesTvdb}:${e.season}:${e.number}`);
  movies = dedupe(movies, (m) => movieKeys(m.imdb, m.tvdb, m.title)[0]);

  episodes = applyPeakPolicy(episodes, minuteBucket, EPISODE_PEAK_PER_MINUTE);
  movies = applyPeakPolicy(movies, dayBucket, MOVIE_PEAK_PER_DAY);

  return { items: [...series, ...episodes, ...movies], stats };
}
