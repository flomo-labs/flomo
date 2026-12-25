import type {
  ImportEpisodeItem,
  ImportItem,
  ImportMovieItem,
  ImportSeriesItem,
  ImportWatch,
} from "@/contracts/import";
import {
  applyPeakPolicy,
  dayBucket,
  EPISODE_PEAK_PER_MINUTE,
  MOVIE_PEAK_PER_DAY,
  minuteBucket,
} from "./dates";
import {
  cleanText as title,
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
import {
  ImportFileError,
  type ParseStats,
  ratingToHalfStars,
} from "./tvtime-format3";

// Suite TV, "Exportar meus dados" (#583): `shows.ndjson` e `movies.ndjson`
// (um JSON por linha). Parser puro: recebe o texto dos arquivos. Nunca lê
// perfil, comentários nem imagens; favoritos, emoções, personagem favorito e
// notas de série ficam fora.

export type ParseSuiteTvInput = {
  showsNdjson?: string;
  moviesNdjson?: string;
  now: Date;
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function readLines(text: string): Obj[] {
  const out: Obj[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === "") continue;
    let data: unknown;
    try {
      data = JSON.parse(line);
    } catch {
      throw new ImportFileError("Arquivo NDJSON inválido.");
    }
    if (isObj(data)) out.push(data);
  }
  return out;
}

// Data em milissegundos (UTC). Vazia, inválida, antes de 1900 ou no futuro
// vira `null`.
export function epochMsToIso(raw: unknown, now: Date): string | null {
  const n = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return null;
  const d = new Date(n);
  if (Number.isNaN(d.getTime())) return null;
  if (d.getUTCFullYear() < 1900 || d.getTime() > now.getTime()) return null;
  return d.toISOString();
}

// `rewatchDates`: só conta data diferente da primeira. Data que não dá para
// ler conta como uma vez sem data.
function rewatchesOf(
  raw: unknown,
  first: string | null,
  now: Date,
): ImportWatch[] {
  const seen = new Set<string>();
  const out: ImportWatch[] = [];
  for (const value of Array.isArray(raw) ? raw : []) {
    const at = epochMsToIso(value, now);
    if (at === null) {
      out.push(UNDATED_WATCH);
    } else if (at !== first && !seen.has(at)) {
      seen.add(at);
      out.push({ watchedAt: at, precision: "exact" });
    }
  }
  return out;
}

const present = (v: unknown) => v !== null && v !== undefined && v !== "";
const truthy = (v: unknown) => v === true;

// Parada vira Abandonado; adiada, Pausado; na vontade de ver, Quero ver. Série
// seguida sem episódio visto também é Quero ver. Nos demais casos o estado
// não muda (a regra automática vale).
export function mapSuiteSeriesState(
  show: Obj,
  watchedCount: number,
): ImportSeriesItem["state"] {
  if (truthy(show.isStopped)) return "dropped";
  if (present(show.snoozedAt) && show.snoozedAt !== 0) return "paused";
  if (truthy(show.isWatchlisted)) return "watchlist";
  return watchedCount === 0 ? "watchlist" : null;
}

export function parseSuiteTv(input: ParseSuiteTvInput): {
  items: ImportItem[];
  stats: ParseStats;
} {
  const stats: ParseStats = {
    seriesSkipped: 0,
    episodesSkipped: 0,
    moviesSkipped: 0,
  };
  const series: ImportSeriesItem[] = [];
  let episodes: ImportEpisodeItem[] = [];
  let movies: ImportMovieItem[] = [];

  for (const show of readLines(input.showsNdjson ?? "")) {
    const tvdb = posInt(show.tvdbId);
    const name = title(show.title);
    if (!tvdb || !name) {
      stats.seriesSkipped++;
      continue;
    }
    const watched = (Array.isArray(show.watched) ? show.watched : []).filter(
      isObj,
    );
    series.push({
      kind: "series",
      tvdb,
      title: name,
      state: mapSuiteSeriesState(show, watched.length),
    });
    for (const ep of watched) {
      const season = nonNegInt(ep.season, MAX_SEASON);
      const number = nonNegInt(ep.number, MAX_EPISODE);
      if (season === null || number === null) {
        stats.episodesSkipped++;
        continue;
      }
      const watchedAt = epochMsToIso(ep.watchedAt, input.now);
      episodes.push({
        kind: "episode",
        seriesTvdb: tvdb,
        seriesTitle: name,
        episodeTvdb: posInt(ep.tvdbEpisodeId),
        season,
        number,
        watchedAt,
        precision: watchedAt ? "exact" : "unknown",
        halfStars: ratingToHalfStars(ep.rating),
        extraWatches: rewatchesOf(ep.rewatchDates, watchedAt, input.now),
      });
    }
  }

  for (const m of readLines(input.moviesNdjson ?? "")) {
    const name = title(m.title);
    if (!name) {
      stats.moviesSkipped++;
      continue;
    }
    // Filme sem data de visto não foi visto: entra em Quero ver.
    const watched = present(m.watchedAt) && m.watchedAt !== 0;
    const watchedAt = watched ? epochMsToIso(m.watchedAt, input.now) : null;
    const year = posInt(m.year);
    movies.push({
      kind: "movie",
      tmdb: posInt(m.realTmdbId),
      imdb: null,
      tvdb: posInt(m.tvdbId),
      title: name,
      year: year && year >= 1870 && year <= 2200 ? year : null,
      releaseYear: null,
      watched,
      watchlist: !watched,
      watchedAt,
      precision: watchedAt ? "exact" : "unknown",
      halfStars: watched ? ratingToHalfStars(m.rating) : null,
      extraWatches: watched
        ? rewatchesOf(m.rewatchDates, watchedAt, input.now)
        : [],
    });
  }

  const episodeKey = (e: ImportEpisodeItem) =>
    `${e.seriesTvdb}:${e.season}:${e.number}`;
  const movieKey = (m: ImportMovieItem) =>
    `${m.tmdb ?? ""}|${m.tvdb ?? ""}|${m.title.toLowerCase()}`;
  // A regra de pico conta cada vez assistida.
  episodes = groupWatches(
    applyPeakPolicy(
      splitWatches(mergeRows(episodes, episodeKey)),
      minuteBucket,
      EPISODE_PEAK_PER_MINUTE,
    ),
    episodeKey,
  );
  movies = groupWatches(
    applyPeakPolicy(
      splitWatches(mergeRows(movies, movieKey)),
      dayBucket,
      MOVIE_PEAK_PER_DAY,
    ),
    movieKey,
  );

  return { items: [...series, ...episodes, ...movies], stats };
}
