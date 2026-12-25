import type {
  ImportEpisodeItem,
  ImportItem,
  ImportMovieItem,
  ImportSeriesItem,
  ImportWatch,
} from "@/contracts/import";
import { parseCsv } from "./csv";
import { IMPORT_MAX_EXTRA_WATCHES } from "@/contracts/import";
import {
  applyPeakPolicy,
  dayBucket,
  EPISODE_PEAK_PER_MINUTE,
  MOVIE_PEAK_PER_DAY,
  minuteBucket,
  toIsoUtc,
} from "./dates";
import {
  cleanText as title,
  dedupe,
  MAX_EPISODE,
  MAX_SEASON,
  nonNegInt,
  posInt,
} from "./normalize";
import {
  groupWatches,
  mergeRows,
  splitWatches,
  UNDATED_WATCH,
} from "./watches";

// Bingers (exportação em CSV): `library.csv` (o que a pessoa tem e o estado),
// `watches.csv` (vistos) e `ratings.csv` (notas). `lists.csv`, favoritos,
// personagem favorito, emoções e itens ocultos nunca são lidos. Parser puro:
// recebe o texto dos arquivos, devolve itens normalizados.

export type ParseBingersInput = {
  libraryCsv?: string;
  watchesCsv?: string;
  ratingsCsv?: string;
  now: Date;
};

export type BingersStats = {
  seriesSkipped: number;
  episodesSkipped: number;
  moviesSkipped: number;
};

export type BingersFiles = {
  libraryCsv?: string;
  watchesCsv?: string;
  ratingsCsv?: string;
};

type Row = Record<string, string>;

// Os nomes dos arquivos (`ratings.csv`) colidem com o Letterboxd: o formato
// se reconhece pelas colunas, não pelo nome.
function headerOf(text: string): Set<string> {
  const line = (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text).split(
    /\r?\n/,
    1,
  )[0];
  return new Set(line.split(",").map((h) => h.trim().replace(/^"|"$/g, "")));
}

const hasAll = (h: Set<string>, ...cols: string[]) =>
  cols.every((c) => h.has(c));

// Separa os CSVs de uma exportação do Bingers, qualquer que seja o nome do
// arquivo. Devolve `null` se não parecer Bingers (precisa de biblioteca ou
// de vistos).
export function detectBingersFiles(
  texts: Readonly<Record<string, string>>,
): BingersFiles | null {
  const out: BingersFiles = {};
  for (const text of Object.values(texts)) {
    const h = headerOf(text);
    if (hasAll(h, "type", "list_status", "added_at")) out.libraryCsv = text;
    else if (hasAll(h, "type", "first_watched_at", "plays"))
      out.watchesCsv = text;
    else if (hasAll(h, "type", "rating", "favorite_character"))
      out.ratingsCsv = text;
  }
  return out.libraryCsv || out.watchesCsv ? out : null;
}

// Nota de 0,5 a 5 estrelas em passos de 0,5 = 1 a 10 meias estrelas.
export function bingersRating(v: string | undefined): number | null {
  const n = Number(v);
  if (!v || v.trim() === "" || !Number.isFinite(n)) return null;
  const half = Math.round(n * 2);
  return half >= 1 && half <= 10 ? half : null;
}

// `following` só vira Quero ver se nada foi visto; com episódio visto vale a
// regra automática (Assistindo). `watching` também fica a cargo dela.
export function bingersSeriesState(
  status: string | undefined,
  hasWatched: boolean,
): ImportSeriesItem["state"] {
  switch ((status ?? "").trim().toLowerCase()) {
    case "stopped":
      return "dropped";
    case "for_later":
      return "paused";
    case "following":
      return hasWatched ? null : "watchlist";
    default:
      return null;
  }
}

const filled = (v: string | undefined) => (v ?? "").trim() !== "";

export function parseBingers(input: ParseBingersInput): {
  items: ImportItem[];
  stats: BingersStats;
} {
  const stats: BingersStats = {
    seriesSkipped: 0,
    episodesSkipped: 0,
    moviesSkipped: 0,
  };
  const library: Row[] = input.libraryCsv ? parseCsv(input.libraryCsv) : [];
  const watches: Row[] = input.watchesCsv ? parseCsv(input.watchesCsv) : [];
  const ratingRows: Row[] = input.ratingsCsv ? parseCsv(input.ratingsCsv) : [];

  // Ocultos ficam de fora, junto com os episódios deles.
  const hiddenSeries = new Set<number>();
  const hiddenMovies = new Set<number>();
  // Os arquivos de episódio às vezes só trazem o id do TMDB da série.
  const tvdbByTmdb = new Map<number, number>();
  for (const row of library) {
    const tmdb = posInt(row.tmdb_id);
    const tvdb = posInt(row.tvdb_id);
    if (row.type === "series" && tmdb && tvdb) tvdbByTmdb.set(tmdb, tvdb);
    if (filled(row.hidden_at)) {
      if (row.type === "series" && tvdb) hiddenSeries.add(tvdb);
      if (row.type === "movie" && tmdb) hiddenMovies.add(tmdb);
    }
  }
  const seriesIdOf = (row: Row) => {
    const tvdb = posInt(row.tvdb_id);
    if (tvdb) return tvdb;
    const tmdb = posInt(row.tmdb_id);
    return tmdb ? (tvdbByTmdb.get(tmdb) ?? null) : null;
  };

  // Notas por episódio e por filme (a de série não existe no Bingers).
  const epRatings = new Map<string, number>();
  const movieRatings = new Map<number, number>();
  for (const row of ratingRows) {
    const half = bingersRating(row.rating);
    if (!half) continue;
    if (row.type === "episode") {
      const sid = seriesIdOf(row);
      const sn = nonNegInt(row.season_number, MAX_SEASON);
      const en = nonNegInt(row.episode_number, MAX_EPISODE);
      if (sid && sn !== null && en !== null)
        epRatings.set(`${sid}:${sn}:${en}`, half);
    } else if (row.type === "movie") {
      const tmdb = posInt(row.tmdb_id);
      if (tmdb) movieRatings.set(tmdb, half);
    }
  }

  let episodes: ImportEpisodeItem[] = [];
  let watchedMovies: ImportMovieItem[] = [];
  const watchedSeries = new Set<number>();
  const watchedMovieIds = new Set<number>();

  for (const row of watches) {
    const at = toIsoUtc(row.first_watched_at, input.now);
    const extraWatches = rewatchesOf(row, input.now);
    if (row.type === "episode") {
      const sid = seriesIdOf(row);
      const sn = nonNegInt(row.season_number, MAX_SEASON);
      const en = nonNegInt(row.episode_number, MAX_EPISODE);
      if (!sid || sn === null || en === null) {
        stats.episodesSkipped++;
        continue;
      }
      if (hiddenSeries.has(sid)) continue;
      watchedSeries.add(sid);
      episodes.push({
        kind: "episode",
        seriesTvdb: sid,
        seriesTitle: title(row.title),
        episodeTvdb: null,
        season: sn,
        number: en,
        watchedAt: at,
        precision: at ? "exact" : "unknown",
        halfStars: epRatings.get(`${sid}:${sn}:${en}`) ?? null,
        extraWatches,
      });
    } else if (row.type === "movie") {
      const tmdb = posInt(row.tmdb_id);
      const name = title(row.title);
      if (!name || (tmdb && hiddenMovies.has(tmdb))) {
        if (!name) stats.moviesSkipped++;
        continue;
      }
      if (tmdb) watchedMovieIds.add(tmdb);
      watchedMovies.push({
        ...movie(
          name,
          null,
          tmdb,
          true,
          at,
          tmdb ? movieRatings.get(tmdb) : null,
        ),
        extraWatches,
      });
    }
  }

  const series: ImportSeriesItem[] = [];
  const toWatch: ImportMovieItem[] = [];
  for (const row of library) {
    if (filled(row.hidden_at)) continue;
    const name = title(row.title);
    if (row.type === "series") {
      const tvdb = posInt(row.tvdb_id);
      if (!tvdb || !name) {
        stats.seriesSkipped++;
        continue;
      }
      series.push({
        kind: "series",
        tvdb,
        title: name,
        state: bingersSeriesState(row.list_status, watchedSeries.has(tvdb)),
      });
    } else if (row.type === "movie") {
      const tmdb = posInt(row.tmdb_id);
      if (!name) {
        stats.moviesSkipped++;
        continue;
      }
      // Filme na biblioteca sem visualização é "quero ver".
      if (tmdb && watchedMovieIds.has(tmdb)) continue;
      if (!tmdb && watchedMovies.some((m) => m.title === name)) continue;
      toWatch.push(movie(name, yearOf(row.year), tmdb, false, null, null));
    }
  }
  // O ano da biblioteca desempata o casamento por nome dos vistos sem id.
  const yearByTmdb = new Map<number, number | null>();
  for (const row of library)
    if (row.type === "movie") {
      const tmdb = posInt(row.tmdb_id);
      if (tmdb) yearByTmdb.set(tmdb, yearOf(row.year));
    }
  watchedMovies = watchedMovies.map((m) =>
    m.tmdb ? { ...m, year: yearByTmdb.get(m.tmdb) ?? null } : m,
  );

  const episodeKey = (e: ImportEpisodeItem) =>
    `${e.seriesTvdb}:${e.season}:${e.number}`;
  const movieKey = (m: ImportMovieItem) =>
    m.tmdb ? `t${m.tmdb}` : `n${m.title}:${m.year ?? ""}`;
  // A regra de pico conta cada vez assistida.
  episodes = groupWatches(
    applyPeakPolicy(
      splitWatches(mergeRows(episodes, episodeKey)),
      minuteBucket,
      EPISODE_PEAK_PER_MINUTE,
    ),
    episodeKey,
  );
  watchedMovies = groupWatches(
    applyPeakPolicy(
      splitWatches(mergeRows(watchedMovies, movieKey)),
      dayBucket,
      MOVIE_PEAK_PER_DAY,
    ),
    movieKey,
  );
  return {
    items: [
      ...uniqueSeries(series),
      ...episodes,
      ...watchedMovies,
      ...dedupe(toWatch, (m) => (m.tmdb ? `t${m.tmdb}` : `n${m.title}`)),
    ],
    stats,
  };
}

// `plays` diz quantas vezes; das repetições, só a última tem data
// (`last_watched_at`).
function rewatchesOf(row: Row, now: Date): ImportWatch[] {
  const plays = Math.min(posInt(row.plays) ?? 1, IMPORT_MAX_EXTRA_WATCHES + 1);
  if (plays < 2) return [];
  const last = toIsoUtc(row.last_watched_at, now);
  const dated: ImportWatch[] =
    last && last !== toIsoUtc(row.first_watched_at, now)
      ? [{ watchedAt: last, precision: "exact" }]
      : [];
  return [
    ...dated,
    ...Array<ImportWatch>(plays - 1 - dated.length).fill(UNDATED_WATCH),
  ];
}

function yearOf(v: string | undefined): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1870 && n <= 2200 ? n : null;
}

function movie(
  name: string,
  year: number | null,
  tmdb: number | null,
  watched: boolean,
  at: string | null,
  halfStars: number | null | undefined,
): ImportMovieItem {
  return {
    kind: "movie",
    imdb: null,
    tvdb: null,
    tmdb,
    title: name,
    year,
    releaseYear: null,
    watched,
    watchlist: !watched,
    watchedAt: at,
    precision: at ? "exact" : "unknown",
    halfStars: watched ? (halfStars ?? null) : null,
  };
}

function uniqueSeries(list: ImportSeriesItem[]): ImportSeriesItem[] {
  return [...new Map(list.map((s) => [s.tvdb, s])).values()];
}
