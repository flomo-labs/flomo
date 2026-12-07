import type { LibraryStatus, WatchedAtPrecision } from "../library/values";
import { PROGRESS_PRECISIONS } from "../library/values";
import type { LibraryEntry, NewImportEvent, NewImportRating } from "./ports";

// Regras da gravação da importação (#223), puras: recebem o que o arquivo diz
// e o que a pessoa já tem, e devolvem o que gravar e o que conflitou. Regras
// em docs/regras-de-negocio.md, seção Importação.
//
// Regra geral (#584): importar só acrescenta ou melhora; nunca troca nem
// remove o que a pessoa escolheu ou escreveu. Onde o arquivo e o Flomo
// discordam, o Flomo fica como está e o conflito é só contado, para a prévia
// avisar. O que o arquivo pode fazer em item que a pessoa já tem: preencher o
// que está vazio (data, nota) e subir série de "Quero ver" para "Assistindo"
// quando o histórico importado mostra que foi vista.

export type SeriesState = "watchlist" | "paused" | "dropped";

export type ResolvedDate = {
  watchedAt: Date | null;
  precision: WatchedAtPrecision;
};

// Item do arquivo já ligado ao catálogo do Flomo.
export type Target =
  | { kind: "series"; titleId: string | null; state: SeriesState | null }
  | {
      kind: "episode";
      titleId: string | null;
      // Nulo = título ainda fora do catálogo (só na prévia).
      episodeId: string | null;
      date: ResolvedDate;
      halfStars: number | null;
    }
  | {
      kind: "movie";
      titleId: string | null;
      watched: boolean;
      watchlist: boolean;
      date: ResolvedDate;
      halfStars: number | null;
    };

// O que a pessoa já tem de um episódio ou filme visto, para saber o que está
// vazio e pode ser preenchido (#584).
export type WatchedItem = {
  // Nenhum registro do histórico do item tem data.
  dateMissing: boolean;
  // O registro sem data que ganha a data do arquivo (o mais recente).
  undatedEventId: string | null;
  // Só episódio: a data do progresso está vazia.
  progressDateMissing: boolean;
  hasRating: boolean;
  // Lote que criou o item, se foi importação: dentro do mesmo lote vale o
  // primeiro gravado, nunca preenche.
  batchId: string | null;
};

export type Snapshot = {
  watchedEpisodeIds: ReadonlySet<string>;
  watchedMovieTitleIds: ReadonlySet<string>;
  library: ReadonlyMap<string, LibraryEntry>;
  // Por `ep:<episódio>` ou `mv:<título>`; sem entrada, nada é preenchido.
  watchedDetails?: ReadonlyMap<string, WatchedItem>;
};

export type ImportConflicts = {
  episodesAlreadyWatched: number;
  moviesAlreadyWatched: number;
  // Título já na biblioteca (sem novidade para gravar).
  titlesAlreadyInLibrary: number;
  // Nota do arquivo descartada porque o item já existia (a nota de quem já
  // tem vale; a do arquivo só entra em item novo).
  ratingsKept: number;
  // Estado de série do arquivo descartado porque a pessoa já tem o dela.
  statesKept: number;
  // O que a importação preenche ou melhora em itens que já existiam (#584).
  datesFilled: number;
  ratingsFilled: number;
  seriesPromoted: number;
};

export type DateFill = {
  titleId: string;
  episodeId: string | null;
  eventId: string;
  watchedAt: Date;
  precision: WatchedAtPrecision;
  // Episódio: o progresso também estava sem data e ganha o dia.
  progress: boolean;
};

export type ImportPlan = {
  libraryRows: { titleId: string; status: LibraryStatus }[];
  statusUpdates: {
    titleId: string;
    status: LibraryStatus;
    replaceable: readonly LibraryStatus[];
  }[];
  progress: { titleId: string; episodeId: string; watchedAt: Date | null }[];
  events: NewImportEvent[];
  ratings: NewImportRating[];
  // Séries novas, sem estado no arquivo, que ganharam episódios: o estado
  // (Assistindo ou Assistido) sai do progresso, como ao marcar à mão.
  seriesToSync: string[];
  // Itens que já existiam e ganham a data do arquivo (#584).
  dateFills: DateFill[];
  // Itens vistos sem nota que ganham a do arquivo (#584).
  ratingFills: NewImportRating[];
  // Séries em "Quero ver" que sobem para "Assistindo" (#584).
  promotedSeries: string[];
  imported: number;
  conflicts: ImportConflicts;
};

const SERIES_STATUS: Record<SeriesState, LibraryStatus> = {
  watchlist: "watchlist",
  paused: "paused",
  dropped: "dropped",
};

// Marcar um filme o põe em "Assistido", qualquer que seja o status anterior
// (mesma regra de marcar à mão).
const MOVIE_REPLACES: readonly LibraryStatus[] = [
  "watchlist",
  "watching",
  "paused",
  "dropped",
];

const MIN_YEAR = 1900;

// Data do arquivo para o que o banco aceita: sem data se a precisão é
// `unknown`, se a data é inválida, anterior a 1900 ou no futuro.
export function resolveImportDate(
  watchedAt: string | null,
  precision: "exact" | "day" | "unknown",
  now: Date,
): ResolvedDate {
  if (!watchedAt || precision === "unknown") {
    return { watchedAt: null, precision: "unknown" };
  }
  const date = new Date(watchedAt);
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() < MIN_YEAR ||
    date.getTime() > now.getTime()
  ) {
    return { watchedAt: null, precision: "unknown" };
  }
  return { watchedAt: date, precision };
}

export function episodeRef(episodeId: string): string {
  return `ep:${episodeId}`;
}
export function movieRef(titleId: string): string {
  return `mv:${titleId}`;
}

// A data mais antiga conhecida fica; com data vence "sem data".
function earliest(a: ResolvedDate, b: ResolvedDate): ResolvedDate {
  if (a.watchedAt === null) return b;
  if (b.watchedAt === null) return a;
  return b.watchedAt < a.watchedAt ? b : a;
}

export function planImport(
  targets: readonly Target[],
  snapshot: Snapshot,
  batchId: string,
): ImportPlan {
  const plan: ImportPlan = {
    libraryRows: [],
    statusUpdates: [],
    progress: [],
    events: [],
    ratings: [],
    seriesToSync: [],
    dateFills: [],
    ratingFills: [],
    promotedSeries: [],
    imported: 0,
    conflicts: {
      episodesAlreadyWatched: 0,
      moviesAlreadyWatched: 0,
      titlesAlreadyInLibrary: 0,
      ratingsKept: 0,
      statesKept: 0,
      datesFilled: 0,
      ratingsFilled: 0,
      seriesPromoted: 0,
    },
  };
  const c = plan.conflicts;

  // Item já visto: preenche data e nota vazias com as do arquivo; o que já
  // tem valor fica como está.
  const fillExisting = (
    ref: string,
    t: {
      titleId: string;
      episodeId: string | null;
      date: ResolvedDate;
      halfStars: number | null;
    },
  ) => {
    const d = snapshot.watchedDetails?.get(ref);
    const mine = d?.batchId === batchId;
    if (
      d &&
      !mine &&
      d.dateMissing &&
      d.undatedEventId &&
      t.date.watchedAt !== null
    ) {
      plan.dateFills.push({
        titleId: t.titleId,
        episodeId: t.episodeId,
        eventId: d.undatedEventId,
        watchedAt: t.date.watchedAt,
        precision: t.date.precision,
        progress:
          t.episodeId !== null &&
          d.progressDateMissing &&
          PROGRESS_PRECISIONS.includes(t.date.precision),
      });
      c.datesFilled += 1;
    }
    if (t.halfStars === null) return;
    if (d && !mine && !d.hasRating) {
      plan.ratingFills.push({
        titleId: t.titleId,
        episodeId: t.episodeId,
        halfStars: t.halfStars,
      });
      c.ratingsFilled += 1;
    } else {
      c.ratingsKept += 1;
    }
  };

  // Reassistidos e repetidos viram um registro só, com a data mais antiga.
  const episodes = new Map<string, Extract<Target, { kind: "episode" }>>();
  const movies = new Map<string, Extract<Target, { kind: "movie" }>>();
  const seriesStates = new Map<string, SeriesState | null>();
  let unknownTitleItems = 0;

  for (const t of targets) {
    if (t.titleId === null) {
      // Título que ainda não está no catálogo (prévia): nada pode existir.
      unknownTitleItems += 1;
      continue;
    }
    if (t.kind === "episode") {
      if (t.episodeId === null) {
        unknownTitleItems += 1;
        continue;
      }
      const prev = episodes.get(t.episodeId);
      episodes.set(
        t.episodeId,
        prev
          ? {
              ...prev,
              date: earliest(prev.date, t.date),
              halfStars: prev.halfStars ?? t.halfStars,
            }
          : t,
      );
    } else if (t.kind === "movie") {
      const prev = movies.get(t.titleId);
      movies.set(
        t.titleId,
        prev
          ? {
              ...prev,
              watched: prev.watched || t.watched,
              watchlist: prev.watchlist || t.watchlist,
              date: earliest(prev.date, t.date),
              halfStars: prev.halfStars ?? t.halfStars,
            }
          : t,
      );
    } else {
      seriesStates.set(
        t.titleId,
        t.state ?? seriesStates.get(t.titleId) ?? null,
      );
    }
  }
  plan.imported += unknownTitleItems;

  // Episódios.
  const newEpisodesByTitle = new Map<string, number>();
  for (const e of episodes.values()) {
    if (e.titleId === null || e.episodeId === null) continue;
    if (snapshot.watchedEpisodeIds.has(e.episodeId)) {
      c.episodesAlreadyWatched += 1;
      fillExisting(episodeRef(e.episodeId), {
        titleId: e.titleId,
        episodeId: e.episodeId,
        date: e.date,
        halfStars: e.halfStars,
      });
      continue;
    }
    plan.imported += 1;
    newEpisodesByTitle.set(
      e.titleId,
      (newEpisodesByTitle.get(e.titleId) ?? 0) + 1,
    );
    const day = PROGRESS_PRECISIONS.includes(e.date.precision)
      ? e.date.watchedAt
      : null;
    plan.progress.push({
      titleId: e.titleId,
      episodeId: e.episodeId,
      watchedAt: day,
    });
    plan.events.push({
      titleId: e.titleId,
      episodeId: e.episodeId,
      watchedAt: e.date.watchedAt,
      precision: e.date.precision,
      externalRef: episodeRef(e.episodeId),
      halfStars: e.halfStars,
    });
    if (e.halfStars !== null) {
      plan.ratings.push({
        titleId: e.titleId,
        episodeId: e.episodeId,
        halfStars: e.halfStars,
      });
    }
  }

  // Séries: o título entra na biblioteca com o estado do arquivo, ou, sem
  // estado, com o que o progresso importado indica. Quem já tem a série
  // mantém o estado dela.
  const seriesTitles = new Set([
    ...seriesStates.keys(),
    ...newEpisodesByTitle.keys(),
  ]);
  for (const titleId of seriesTitles) {
    const state = seriesStates.get(titleId) ?? null;
    const gotEpisodes = (newEpisodesByTitle.get(titleId) ?? 0) > 0;
    const existing = snapshot.library.get(titleId);
    if (!existing) {
      if (state) {
        plan.libraryRows.push({ titleId, status: SERIES_STATUS[state] });
      } else if (gotEpisodes) {
        plan.libraryRows.push({ titleId, status: "watching" });
        plan.seriesToSync.push(titleId);
      } else {
        continue;
      }
      if (!gotEpisodes) plan.imported += 1;
      continue;
    }
    if (existing.importBatchId === batchId) {
      // Entrou por este lote (chamada anterior): o arquivo ainda manda.
      if (state) {
        plan.statusUpdates.push({
          titleId,
          status: SERIES_STATUS[state],
          replaceable: ["watching", "watchlist", "paused", "dropped"],
        });
      } else if (gotEpisodes) {
        plan.seriesToSync.push(titleId);
      }
      continue;
    }
    if (gotEpisodes && existing.status === "watchlist") {
      // Episódios novos mostram que a pessoa viu a série: "Quero ver" sobe
      // para "Assistindo" (ou "Assistido", pela regra de série encerrada).
      // Pausado, Abandonado e Assistido nunca mudam.
      plan.statusUpdates.push({
        titleId,
        status: "watching",
        replaceable: ["watchlist"],
      });
      plan.seriesToSync.push(titleId);
      plan.promotedSeries.push(titleId);
      c.seriesPromoted += 1;
      continue;
    }
    if (state) {
      if (SERIES_STATUS[state] === existing.status) {
        c.titlesAlreadyInLibrary += 1;
      } else {
        c.statesKept += 1;
      }
    } else if (!gotEpisodes) {
      c.titlesAlreadyInLibrary += 1;
    }
  }

  // Filmes.
  for (const [titleId, m] of movies) {
    const existing = snapshot.library.get(titleId);
    if (m.watched) {
      if (snapshot.watchedMovieTitleIds.has(titleId)) {
        c.moviesAlreadyWatched += 1;
        fillExisting(movieRef(titleId), {
          titleId,
          episodeId: null,
          date: m.date,
          halfStars: m.halfStars,
        });
        continue;
      }
      plan.imported += 1;
      plan.events.push({
        titleId,
        episodeId: null,
        watchedAt: m.date.watchedAt,
        precision: m.date.precision,
        externalRef: movieRef(titleId),
        halfStars: m.halfStars,
      });
      if (m.halfStars !== null) {
        plan.ratings.push({ titleId, episodeId: null, halfStars: m.halfStars });
      }
      if (existing) {
        plan.statusUpdates.push({
          titleId,
          status: "watched",
          replaceable: MOVIE_REPLACES,
        });
      } else {
        plan.libraryRows.push({ titleId, status: "watched" });
      }
    } else if (m.watchlist) {
      if (existing) {
        c.titlesAlreadyInLibrary += 1;
      } else {
        plan.imported += 1;
        plan.libraryRows.push({ titleId, status: "watchlist" });
      }
    }
  }
  return plan;
}
