import type { ImportEpisodeItem, ImportMovieItem } from "@/contracts/import";
import { parseCsv } from "./csv";
import {
  applyPeakPolicy,
  dayBucket,
  EPISODE_PEAK_PER_MINUTE,
  MOVIE_PEAK_PER_DAY,
  minuteBucket,
  toIsoUtc,
} from "./dates";
import { normalizeTitle } from "./match";
import {
  cleanText as title,
  dedupe,
  MAX_EPISODE,
  MAX_SEASON,
  nonNegInt,
  posInt,
} from "./normalize";
import { groupWatches } from "./watches";

// TV Time, exportação oficial (formato 1, pasta "GDPR"). Só lê dois arquivos:
// `tracking-prod-records-v2.csv` (episódios vistos) e
// `tracking-prod-records.csv` (episódios antigos, filmes vistos e filmes para
// ver). Credenciais, dispositivo, IP, amigos, comentários e dados pessoais
// nunca são lidos. Sem série pelo nome nem nota: nota de episódio e de filme
// do arquivo oficial ainda tem semântica não confirmada.

export type ParseOfficialInput = {
  trackingV2Csv?: string;
  trackingCsv?: string;
  now: Date;
};

export type OfficialStats = { episodesSkipped: number; moviesSkipped: number };

// Data de lançamento do TV Time: `0001-01-01` quer dizer "não sei".
function releaseYear(v: string | undefined): number | null {
  const m = /^(\d{4})-/.exec(v ?? "");
  const year = m ? Number(m[1]) : null;
  return year && year >= 1870 && year <= 2200 ? year : null;
}

// `watch_date` vem em epoch (segundos ou milissegundos); quando existe, é a
// melhor data do arquivo.
function epochToIso(v: string | undefined, now: Date): string | null {
  const n = Number(v);
  if (!v || !Number.isFinite(n) || n <= 0) return null;
  const d = new Date(n < 1e11 ? n * 1000 : n);
  return Number.isNaN(d.getTime()) ? null : toIsoUtc(d.toISOString(), now);
}

export function parseTvTimeOfficial(input: ParseOfficialInput): {
  items: (ImportEpisodeItem | ImportMovieItem)[];
  stats: OfficialStats;
} {
  const stats: OfficialStats = { episodesSkipped: 0, moviesSkipped: 0 };
  let episodes: ImportEpisodeItem[] = [];
  let movies: ImportMovieItem[] = [];

  // Marcação em lote não diz quando a pessoa viu.
  const watchedAtOf = (row: Record<string, string>) =>
    (row.bulk_type ?? "").trim() !== ""
      ? null
      : toIsoUtc(row.created_at, input.now);

  const pushEpisode = (
    seriesId: unknown,
    episodeId: unknown,
    season: unknown,
    number: unknown,
    watchedAt: string | null,
  ) => {
    const seriesTvdb = posInt(seriesId);
    const sn = nonNegInt(season, MAX_SEASON);
    const en = nonNegInt(number, MAX_EPISODE);
    if (!seriesTvdb || sn === null || en === null) {
      stats.episodesSkipped++;
      return;
    }
    episodes.push({
      kind: "episode",
      seriesTvdb,
      seriesTitle: null,
      episodeTvdb: posInt(episodeId),
      season: sn,
      number: en,
      watchedAt,
      precision: watchedAt ? "exact" : "unknown",
      halfStars: null,
    });
  };

  // Cada linha `rewatch-episode` é uma repetição. As repetições dos outros
  // arquivos são cópias parciais destas e ficam de fora.
  const rewatchRows: Record<string, string>[] = [];
  if (input.trackingV2Csv) {
    for (const row of parseCsv(input.trackingV2Csv)) {
      const key = row.key ?? "";
      if (key.startsWith("rewatch-episode")) rewatchRows.push(row);
      if (!key.startsWith("watch-episode")) continue;
      pushEpisode(row.s_id, row.ep_id, row.s_no, row.ep_no, watchedAtOf(row));
    }
  }

  if (input.trackingCsv) {
    for (const row of parseCsv(input.trackingCsv)) {
      const type = (row.type ?? "").toLowerCase();
      const entity = (row.entity_type ?? "").toLowerCase();
      if (entity === "episode" && type === "watch") {
        const at =
          epochToIso(row.watch_date, input.now) ??
          toIsoUtc(row.created_at, input.now);
        pushEpisode(
          row.series_id,
          row.episode_id,
          row.season_number,
          row.episode_number,
          at,
        );
      } else if (
        entity === "movie" &&
        (type === "watch" || type === "towatch")
      ) {
        const name = title(row.movie_name);
        if (!name) {
          stats.moviesSkipped++;
          continue;
        }
        const watched = type === "watch";
        const at = watched ? toIsoUtc(row.created_at, input.now) : null;
        movies.push({
          kind: "movie",
          imdb: null,
          tvdb: null,
          title: name,
          year: null,
          releaseYear: releaseYear(row.release_date),
          watched,
          watchlist: !watched,
          watchedAt: at,
          precision: at ? "exact" : "unknown",
          halfStars: null,
        });
      }
    }
  }

  // Mesmo episódio nos dois arquivos: a primeira vez é uma só, com a data
  // mais antiga.
  const episodeKey = (e: ImportEpisodeItem) =>
    `${e.seriesTvdb}:${e.season}:${e.number}`;
  episodes = dedupe(episodes, episodeKey);
  // A repetição segue a numeração da primeira vez do mesmo episódio.
  const byTvdb = new Map(
    episodes.flatMap((e) => (e.episodeTvdb ? [[e.episodeTvdb, e]] : [])),
  );
  for (const row of rewatchRows) {
    const at = watchedAtOf(row);
    const first = byTvdb.get(posInt(row.ep_id) ?? 0);
    if (first) {
      episodes.push({
        ...first,
        watchedAt: at,
        precision: at ? "exact" : "unknown",
      });
    } else {
      pushEpisode(
        row.s_id,
        row.ep_id,
        row.s_no || row.season_number,
        row.ep_no || row.episode_number,
        at,
      );
    }
  }
  // Filme visto vence o "para ver" do mesmo filme (mesmo nome, sem acento nem
  // caixa; ano desconhecido combina com qualquer ano).
  const watchedYears = new Map<string, Set<number | null>>();
  for (const m of movies) {
    if (!m.watched) continue;
    const key = normalizeTitle(m.title);
    watchedYears.set(
      key,
      (watchedYears.get(key) ?? new Set()).add(m.releaseYear),
    );
  }
  movies = dedupe(
    movies.filter((m) => {
      if (m.watched) return true;
      const years = watchedYears.get(normalizeTitle(m.title));
      return !(
        years &&
        (m.releaseYear === null || years.has(null) || years.has(m.releaseYear))
      );
    }),
    (m) => `${normalizeTitle(m.title)}:${m.releaseYear ?? ""}:${m.watched}`,
  );

  // A regra de pico conta cada vez assistida.
  episodes = groupWatches(
    applyPeakPolicy(episodes, minuteBucket, EPISODE_PEAK_PER_MINUTE),
    episodeKey,
  );
  movies = applyPeakPolicy(movies, dayBucket, MOVIE_PEAK_PER_DAY);
  return { items: [...episodes, ...movies], stats };
}
