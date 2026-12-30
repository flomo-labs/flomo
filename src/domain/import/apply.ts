import type { ImportEntry, ImportMatch, ImportWatch } from "@/contracts/import";
import { ensureTitleByRef, type TitleErrorCode } from "../catalog/titles";
import type { CatalogDeps } from "../catalog/ports";
import type { CatalogRef } from "../catalog/types";
import { syncSeriesStatus, type LibraryDeps } from "../library/mark-watched";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import {
  episodeRef,
  movieRef,
  planImport,
  resolveImportDate,
  type ImportConflicts,
  type SeriesState,
  type Target,
} from "./plan";
import type {
  ImportBatchRow,
  ImportWatchSource,
  ImportPendingRow,
  ImportRepository,
  NewImportChange,
  NewImportPending,
} from "./ports";
import { seriesKeyOf } from "./series-key";
import { undoExpired } from "./undo";
import type { ImportSource } from "./values";

// Gravação da importação (#223). O arquivo já foi lido e casado com o
// catálogo (#222); aqui o lote de itens é gravado na biblioteca, sem
// sobrescrever nada, e o que não casou vai para a fila de pendências. O
// catálogo é preparado fora da transação do usuário (rede do provedor), e só
// depois `commitImport` roda dentro dela.

export type ImportErrorCode =
  | "INVALID_INPUT"
  | "BATCH_NOT_FOUND"
  | "BATCH_CLOSED"
  | "BATCH_UNDONE"
  | "UNDO_EXPIRED"
  | "PENDING_NOT_FOUND"
  | "PENDING_RESOLVED"
  | "NO_CANDIDATE"
  | "NOT_FOUND"
  | "DAILY_LIMIT"
  | TitleErrorCode;

// Importações novas por pessoa em 24 horas.
export const IMPORT_DAILY_BATCH_LIMIT = 5;

export type ImportDeps = LibraryDeps & { imports: ImportRepository };

type Resolved =
  | {
      kind: "series";
      ref: CatalogRef;
      seriesTvdb: number | null;
      state: SeriesState | null;
      rawTitle: string;
    }
  | {
      kind: "episode";
      show: CatalogRef;
      seriesTvdb: number | null;
      season: number;
      number: number;
      watchedAt: string | null;
      precision: "exact" | "day" | "unknown";
      extraWatches?: ImportWatch[];
      halfStars: number | null;
      rawTitle: string;
    }
  | {
      kind: "movie";
      ref: CatalogRef;
      watched: boolean;
      watchlist: boolean;
      watchedAt: string | null;
      precision: "exact" | "day" | "unknown";
      extraWatches?: ImportWatch[];
      halfStars: number | null;
      rawTitle: string;
      year: number | null;
    };

export type Prepared = Resolved & { titleId: string | null };

const refOf = (r: Resolved): CatalogRef =>
  r.kind === "episode" ? r.show : r.ref;

// Pendência a partir do que o arquivo dizia, para confirmar depois sem perder
// data nem nota.
function pendingFrom(
  r: Resolved,
  reason: "no_match" | "ambiguous",
  match: Extract<ImportMatch, { status: "unmatched" }> | null,
): NewImportPending {
  // Sem resultado de casamento (o catálogo não tinha o título), o título já
  // casado vira o único candidato. Exceção: episódio nunca oferece a série
  // como candidato (confirmar casaria o episódio com a série inteira); a fila
  // fica sem sugestão e a pessoa escolhe a série na busca.
  const candidates = match
    ? match.candidates.map((c) => ({
        ref: c.ref,
        title: c.title,
        originalTitle: c.originalTitle ?? null,
        posterPath: c.posterPath ?? null,
        releaseDate: c.releaseDate,
      }))
    : r.kind === "episode"
      ? []
      : [{ ref: refOf(r), title: r.rawTitle.slice(0, 300), releaseDate: null }];
  const base = {
    reason,
    candidates,
    preselected: match
      ? match.preselected
      : r.kind === "episode"
        ? null
        : refOf(r),
    watchedAt: null as Date | null,
    watchedAtPrecision: null as ImportPendingRow["watchedAtPrecision"],
    ratingHalfStars: null as number | null,
    extraWatches: null as ImportWatch[] | null,
    watched: null as boolean | null,
    watchlist: null as boolean | null,
    seriesState: null as ImportPendingRow["seriesState"],
    seriesTvdb: r.kind === "movie" ? null : r.seriesTvdb,
    year: null as number | null,
    seasonNumber: null as number | null,
    episodeNumber: null as number | null,
  };
  const when = (at: string | null, precision: "exact" | "day" | "unknown") => ({
    watchedAt: at && precision !== "unknown" ? new Date(at) : null,
    watchedAtPrecision: (at && precision !== "unknown"
      ? precision
      : "unknown") as ImportPendingRow["watchedAtPrecision"],
  });
  const repeats = (list: ImportWatch[] | undefined) =>
    list?.length
      ? list.map((w): ImportWatch =>
          w.watchedAt && w.precision !== "unknown"
            ? w
            : { watchedAt: null, precision: "unknown" },
        )
      : null;
  const rawTitle = r.rawTitle.slice(0, 300);
  if (r.kind === "series") {
    return { ...base, kind: "series", rawTitle, seriesState: r.state };
  }
  if (r.kind === "episode") {
    return {
      ...base,
      kind: "episode",
      rawTitle,
      seasonNumber: r.season,
      episodeNumber: r.number,
      ratingHalfStars: r.halfStars,
      extraWatches: repeats(r.extraWatches),
      ...when(r.watchedAt, r.precision),
    };
  }
  return {
    ...base,
    kind: "movie",
    rawTitle,
    year: r.year,
    watched: r.watched,
    watchlist: r.watchlist,
    ratingHalfStars: r.halfStars,
    extraWatches: repeats(r.extraWatches),
    ...when(r.watchedAt, r.precision),
  };
}

export type SplitEntries = {
  resolved: Resolved[];
  pending: NewImportPending[];
  skipped: number;
};

// Referência de enfeite: a pendência não usa o catálogo, só o que o arquivo
// dizia (os candidatos vêm do resultado do casamento).
const NO_REF: CatalogRef = { mediaType: "tv", externalId: "0" };

function itemToResolved(item: ImportEntry["item"], ref: CatalogRef): Resolved {
  if (item.kind === "series") {
    return {
      kind: "series",
      ref,
      seriesTvdb: item.tvdb,
      state: item.state,
      rawTitle: item.title,
    };
  }
  if (item.kind === "episode") {
    return {
      kind: "episode",
      show: ref,
      seriesTvdb: item.seriesTvdb,
      season: item.season,
      number: item.number,
      watchedAt: item.watchedAt,
      precision: item.precision,
      extraWatches: item.extraWatches,
      halfStars: item.halfStars,
      rawTitle: item.seriesTitle ?? `Série ${item.seriesTvdb}`,
    };
  }
  return {
    kind: "movie",
    ref,
    watched: item.watched,
    watchlist: item.watchlist,
    watchedAt: item.watchedAt,
    precision: item.precision,
    extraWatches: item.extraWatches,
    halfStars: item.halfStars,
    rawTitle: item.title,
    year: item.year ?? item.releaseYear,
  };
}

// Separa o que casou, o que vai para a fila e o que se descarta (especial
// que o catálogo não tem). Confere que o resultado do casamento é do mesmo
// tipo do item.
export function splitEntries(
  entries: readonly ImportEntry[],
): Result<SplitEntries, "INVALID_INPUT"> {
  const out: SplitEntries = { resolved: [], pending: [], skipped: 0 };
  for (const { item, match } of entries) {
    if (match.kind !== item.kind) {
      return fail("INVALID_INPUT", "Item e casamento não combinam.");
    }
    if (match.status === "skipped") {
      out.skipped += 1;
    } else if (
      match.status === "unmatched" &&
      item.kind === "series" &&
      item.state === null
    ) {
      // Série sem estado nem episódios no arquivo: não há o que gravar.
      out.skipped += 1;
    } else if (match.status === "unmatched") {
      out.pending.push(
        pendingFrom(itemToResolved(item, NO_REF), match.reason, match),
      );
    } else if (match.kind === "episode") {
      const r = itemToResolved(item, match.show);
      // A temporada e o número que valem são os do casamento.
      if (r.kind === "episode") {
        out.resolved.push({ ...r, season: match.season, number: match.number });
      }
    } else {
      out.resolved.push(itemToResolved(item, match.ref));
    }
  }
  return ok(out);
}

const FETCH_CONCURRENCY = 5;

// Garante os títulos no catálogo (`create`) ou só os procura (prévia, que não
// grava nada). Título que o provedor não conhece vira pendência.
export async function prepareTargets(
  catalog: CatalogDeps,
  resolved: readonly Resolved[],
  create: boolean,
): Promise<
  Result<{ prepared: Prepared[]; pending: NewImportPending[] }, TitleErrorCode>
> {
  const refs = new Map<string, CatalogRef>();
  for (const r of resolved) {
    const ref = refOf(r);
    refs.set(`${ref.mediaType}:${ref.externalId}`, ref);
  }
  const ids = new Map<string, string | null>();
  const list = [...refs.entries()];
  for (let i = 0; i < list.length; i += FETCH_CONCURRENCY) {
    const results = await Promise.all(
      list.slice(i, i + FETCH_CONCURRENCY).map(async ([key, ref]) => {
        if (!create) {
          const found = await catalog.store.findTitleByRef(ref);
          return { key, id: found?.id ?? null, error: null };
        }
        const ensured = await ensureTitleByRef(catalog, ref);
        if (ensured.ok) return { key, id: ensured.value, error: null };
        // O provedor não conhece o título: vai para a fila.
        if (ensured.error.code === "TITLE_NOT_FOUND") {
          return { key, id: null, error: null };
        }
        return { key, id: null, error: ensured };
      }),
    );
    for (const r of results) {
      if (r.error) return r.error;
      ids.set(r.key, r.id);
    }
  }
  const prepared: Prepared[] = [];
  const pending: NewImportPending[] = [];
  for (const r of resolved) {
    const ref = refOf(r);
    const titleId = ids.get(`${ref.mediaType}:${ref.externalId}`) ?? null;
    if (titleId === null && create) {
      pending.push(pendingFrom(r, "no_match", null));
    } else {
      prepared.push({ ...r, titleId });
    }
  }
  return ok({ prepared, pending });
}

export type ImportCounts = {
  imported: number;
  merged: number;
  ignored: number;
  unmatched: number;
};

export type ImportApplyResult = ImportCounts & {
  batchId: string;
  conflicts: ImportConflicts;
};

async function targetsOf(
  deps: ImportDeps,
  prepared: readonly Prepared[],
  now: Date,
): Promise<{ targets: Target[]; missing: Prepared[] }> {
  // Episódios por título numa consulta só.
  const wanted = new Map<string, { season: number; number: number }[]>();
  for (const p of prepared) {
    if (p.kind === "episode" && p.titleId) {
      const list = wanted.get(p.titleId) ?? [];
      list.push({ season: p.season, number: p.number });
      wanted.set(p.titleId, list);
    }
  }
  const episodeIds = new Map<string, Map<string, string>>();
  for (const [titleId, list] of wanted) {
    episodeIds.set(titleId, await deps.imports.findEpisodeIds(titleId, list));
  }
  const repeatsOf = (p: { extraWatches?: ImportWatch[] }) =>
    (p.extraWatches ?? []).map((w) =>
      resolveImportDate(w.watchedAt, w.precision, now),
    );
  const targets: Target[] = [];
  const missing: Prepared[] = [];
  for (const p of prepared) {
    if (p.kind === "series") {
      targets.push({ kind: "series", titleId: p.titleId, state: p.state });
    } else if (p.kind === "episode") {
      const episodeId = p.titleId
        ? (episodeIds.get(p.titleId)?.get(`${p.season}:${p.number}`) ?? null)
        : null;
      if (p.titleId && episodeId === null) {
        missing.push(p);
        continue;
      }
      targets.push({
        kind: "episode",
        titleId: p.titleId,
        episodeId,
        date: resolveImportDate(p.watchedAt, p.precision, now),
        repeats: repeatsOf(p),
        halfStars: p.halfStars,
      });
    } else {
      targets.push({
        kind: "movie",
        titleId: p.titleId,
        watched: p.watched,
        watchlist: p.watchlist,
        date: resolveImportDate(p.watchedAt, p.precision, now),
        repeats: repeatsOf(p),
        halfStars: p.halfStars,
      });
    }
  }
  return { targets, missing };
}

async function snapshotOf(
  deps: ImportDeps,
  userId: string,
  targets: readonly Target[],
) {
  const titleIds = [
    ...new Set(targets.flatMap((t) => (t.titleId ? [t.titleId] : []))),
  ];
  const episodeIds = targets.flatMap((t) =>
    t.kind === "episode" && t.episodeId ? [t.episodeId] : [],
  );
  const movieIds = targets.flatMap((t) =>
    t.kind === "movie" && t.titleId ? [t.titleId] : [],
  );
  // Uma consulta de cada vez, nunca em paralelo: `commitImport` roda numa
  // transação (o `withUser` da borda), e numa transação o postgres.js manda as
  // consultas simultâneas em fila na mesma conexão, mesmo com
  // `max_pipeline: 1` (que só vale fora de transação). O Supavisor anterior à
  // 2.10 não responde a consultas em fila e a gravação ficaria presa (#527).
  const watchedEpisodeIds = await deps.imports.findWatchedEpisodeIds(
    userId,
    episodeIds,
  );
  const watchedMovieTitleIds = await deps.imports.findWatchedMovieTitleIds(
    userId,
    movieIds,
  );
  const library = await deps.imports.findLibraryEntries(userId, titleIds);
  const watchedDetails = await deps.imports.findWatchedDetails(
    userId,
    [...watchedEpisodeIds],
    [...watchedMovieTitleIds],
  );
  return { watchedEpisodeIds, watchedMovieTitleIds, library, watchedDetails };
}

// Formato de `import_changes.new_value` do histórico: `<data ISO>|<precisão>`.
export const eventDateValue = (at: Date, precision: string) =>
  `${at.toISOString()}|${precision}`;

function mergedOf(c: ImportConflicts): number {
  return (
    c.episodesAlreadyWatched + c.moviesAlreadyWatched + c.titlesAlreadyInLibrary
  );
}

const PREVIEW_BATCH = "00000000-0000-0000-0000-000000000000";

// Prévia: o que aconteceria, sem gravar nada (nem o catálogo).
export async function previewImport(
  deps: ImportDeps,
  user: AuthenticatedUser,
  prepared: readonly Prepared[],
  pendingCount: number,
  skipped: number,
): Promise<ImportCounts & { conflicts: ImportConflicts }> {
  const { targets, missing } = await targetsOf(deps, prepared, deps.now());
  const snapshot = await snapshotOf(deps, user.id, targets);
  const plan = planImport(targets, snapshot, PREVIEW_BATCH);
  return {
    imported: plan.imported,
    merged: mergedOf(plan.conflicts),
    ignored: skipped + missing.length,
    unmatched: pendingCount,
    conflicts: plan.conflicts,
  };
}

export type CommitParams = {
  batchId: string | null;
  source: ImportSource;
  fileFormat: string;
  prepared: readonly Prepared[];
  pending: readonly NewImportPending[];
  skipped: number;
  // `false` na confirmação de uma pendência: se o item ainda não existe no
  // catálogo, a pessoa fica sabendo, em vez de a fila ganhar outra linha. Só a
  // confirmação grava em lote já concluído.
  recordPending?: boolean;
};

const SOURCE_OF: Record<string, ImportWatchSource> = {
  tvtime: "import_tvtime",
  letterboxd: "import_letterboxd",
  suitetv: "import_suitetv",
  bingers: "import_bingers",
};

// Teto por pessoa e por dia (#656): cada importação grande gasta CPU de função;
// o limite protege a franquia mensal da hospedagem.
export async function openBatch(
  deps: ImportDeps,
  user: AuthenticatedUser,
  source: ImportSource,
  fileFormat: string,
): Promise<Result<string, "DAILY_LIMIT">> {
  const since = new Date(deps.now().getTime() - 24 * 60 * 60 * 1000);
  if (
    (await deps.imports.countBatchesSince(user.id, since)) >=
    IMPORT_DAILY_BATCH_LIMIT
  ) {
    return fail(
      "DAILY_LIMIT",
      `Você já começou ${IMPORT_DAILY_BATCH_LIMIT} importações nas últimas 24 horas. Tente de novo amanhã.`,
    );
  }
  return ok(await deps.imports.createBatch(user.id, source, fileFormat));
}

export async function commitImport(
  deps: ImportDeps,
  user: AuthenticatedUser,
  params: CommitParams,
): Promise<Result<ImportApplyResult, ImportErrorCode>> {
  const source = SOURCE_OF[params.source];
  if (!source) return fail("INVALID_INPUT", "Origem não suportada.");

  let batchId = params.batchId;
  if (batchId === null) {
    const opened = await openBatch(
      deps,
      user,
      params.source,
      params.fileFormat,
    );
    if (!opened.ok) return opened;
    batchId = opened.value;
  } else {
    const batch = await deps.imports.lockBatch(user.id, batchId);
    if (!batch) return fail("BATCH_NOT_FOUND", "Importação não encontrada.");
    if (batch.status === "undone") {
      return fail("BATCH_UNDONE", "Esta importação foi desfeita.");
    }
    if (batch.status !== "applying" && params.recordPending !== false) {
      return fail("BATCH_CLOSED", "Esta importação já foi concluída.");
    }
    if (batch.source !== params.source) {
      return fail("INVALID_INPUT", "Origem diferente da do lote.");
    }
  }

  const now = deps.now();
  const { targets, missing } = await targetsOf(deps, params.prepared, now);
  const snapshot = await snapshotOf(deps, user.id, targets);
  const plan = planImport(targets, snapshot, batchId);

  const pending: NewImportPending[] = [...params.pending];
  // Ao confirmar uma pendência, o episódio que falta ainda avisa a pessoa; no
  // lote, ele conta como ignorado (nunca vira pendência da série).
  const confirming = params.recordPending === false;
  if (confirming) {
    for (const m of missing) pending.push(pendingFrom(m, "no_match", null));
  }
  if (confirming && pending.length > 0) {
    return fail("NOT_FOUND", "O item ainda não existe no catálogo.");
  }

  // Ordem: as linhas de `user_titles` primeiro (travam o título), depois o
  // progresso e o histórico.
  await deps.imports.insertLibraryEntries(user.id, batchId, plan.libraryRows);
  for (const u of plan.statusUpdates) {
    await deps.imports.updateLibraryStatus(
      user.id,
      u.titleId,
      u.status,
      u.replaceable,
    );
  }
  await deps.imports.insertProgress(user.id, batchId, plan.progress);
  const created = await deps.imports.insertRatingsIfAbsent(
    user.id,
    plan.ratings,
  );
  await deps.imports.insertEvents(
    user.id,
    batchId,
    source,
    plan.events.map((e) => {
      const key = e.episodeId ? episodeRef(e.episodeId) : movieRef(e.titleId);
      return created.has(key) ? e : { ...e, halfStars: null };
    }),
  );
  for (const titleId of plan.seriesToSync) {
    await syncSeriesStatus(deps, user.id, titleId, false);
  }

  // Preenchimentos em itens que já existiam (#584), com o valor de antes
  // guardado para o desfazer.
  const changes: NewImportChange[] = [];
  for (const f of plan.dateFills) {
    if (
      await deps.imports.fillEventDate(
        user.id,
        f.eventId,
        f.watchedAt,
        f.precision,
      )
    ) {
      changes.push({
        field: "event_watched_at",
        titleId: f.titleId,
        episodeId: f.episodeId,
        eventId: f.eventId,
        prevValue: null,
        newValue: eventDateValue(f.watchedAt, f.precision),
      });
    }
  }
  for (const a of plan.progressAdvances) {
    const moved = await deps.imports.advanceProgressDate(
      user.id,
      a.episodeId,
      a.watchedAt,
    );
    if (!moved) continue;
    changes.push({
      field: "progress_watched_at",
      titleId: a.titleId,
      episodeId: a.episodeId,
      prevValue: moved.previous?.toISOString() ?? null,
      newValue: a.watchedAt.toISOString(),
    });
  }
  if (plan.ratingFills.length > 0) {
    const created = await deps.imports.insertRatingsIfAbsent(
      user.id,
      plan.ratingFills,
    );
    for (const r of plan.ratingFills) {
      const key = r.episodeId ? episodeRef(r.episodeId) : movieRef(r.titleId);
      if (!created.has(key)) continue;
      changes.push({
        field: "rating",
        titleId: r.titleId,
        episodeId: r.episodeId,
        prevValue: null,
        newValue: String(r.halfStars),
      });
    }
  }
  if (plan.promotedSeries.length > 0) {
    const after = await deps.imports.findLibraryEntries(
      user.id,
      plan.promotedSeries,
    );
    for (const titleId of plan.promotedSeries) {
      const status = after.get(titleId)?.status;
      // Só o que o próprio lote subiu: outro estado veio de fora dele.
      if (status !== "watching" && status !== "watched") continue;
      changes.push({
        field: "status",
        titleId,
        episodeId: null,
        prevValue: "watchlist",
        newValue: status,
      });
    }
  }
  await deps.imports.recordChanges(user.id, batchId, changes);
  if (pending.length > 0) {
    await deps.imports.insertPending(user.id, batchId, pending);
  }

  const counts: ImportCounts = {
    imported: plan.imported,
    merged: mergedOf(plan.conflicts),
    ignored: params.skipped + (confirming ? 0 : missing.length),
    unmatched: pending.length,
  };
  await deps.imports.addBatchCounts(user.id, batchId, counts);
  return ok({ batchId, ...counts, conflicts: plan.conflicts });
}

// Última chamada do lote: marca como concluído.
export async function finishImport(
  deps: ImportDeps,
  user: AuthenticatedUser,
  batchId: string,
): Promise<Result<{ batchId: string }, ImportErrorCode>> {
  const batch = await deps.imports.lockBatch(user.id, batchId);
  if (!batch) return fail("BATCH_NOT_FOUND", "Importação não encontrada.");
  if (batch.status === "undone") {
    return fail("BATCH_UNDONE", "Esta importação foi desfeita.");
  }
  if (batch.status === "applying") {
    await deps.imports.finishBatch(user.id, batchId);
  }
  return ok({ batchId });
}

// Desfaz o lote inteiro: apaga o que ele criou, nada do que já existia.
export async function undoImport(
  deps: ImportDeps,
  user: AuthenticatedUser,
  batchId: string,
  now: Date = new Date(),
): Promise<Result<{ removed: number }, ImportErrorCode>> {
  const batch = await deps.imports.lockBatch(user.id, batchId);
  if (!batch) return fail("BATCH_NOT_FOUND", "Importação não encontrada.");
  if (batch.status === "undone") {
    return fail("BATCH_UNDONE", "Esta importação já foi desfeita.");
  }
  if (undoExpired(batch.createdAt, now)) {
    return fail("UNDO_EXPIRED", "O prazo para desfazer terminou.");
  }
  const removed = await deps.imports.undoBatch(user.id, batchId);
  return ok({ removed });
}

export function resolvedFromPending(
  row: ImportPendingRow,
  ref: CatalogRef,
): Resolved {
  const date = {
    extraWatches: row.extraWatches ?? undefined,
    watchedAt: row.watchedAt ? row.watchedAt.toISOString() : null,
    precision: (row.watchedAtPrecision === "exact" ||
    row.watchedAtPrecision === "day"
      ? row.watchedAtPrecision
      : "unknown") as "exact" | "day" | "unknown",
  };
  if (row.kind === "series") {
    return {
      kind: "series",
      ref,
      seriesTvdb: row.seriesTvdb,
      state: row.seriesState,
      rawTitle: row.rawTitle,
    };
  }
  if (row.kind === "episode") {
    return {
      kind: "episode",
      show: ref,
      seriesTvdb: row.seriesTvdb,
      season: row.seasonNumber ?? 0,
      number: row.episodeNumber ?? 0,
      halfStars: row.ratingHalfStars,
      rawTitle: row.rawTitle,
      ...date,
    };
  }
  return {
    kind: "movie",
    ref,
    watched: row.watched ?? false,
    watchlist: row.watchlist ?? false,
    halfStars: row.ratingHalfStars,
    rawTitle: row.rawTitle,
    year: row.year,
    ...date,
  };
}

// Escolhe o candidato: o informado, senão o pré-selecionado; só vale um que
// o casamento ofereceu e que é do tipo certo.
export function pickCandidate(
  row: ImportPendingRow,
  chosen: CatalogRef | undefined,
  // Título escolhido na busca (#574): vale qualquer um do tipo certo; a
  // existência no catálogo é conferida depois, ao preparar a gravação.
  fromSearch = false,
): CatalogRef | null {
  const ref = fromSearch ? chosen : (chosen ?? row.preselected);
  if (!ref) return null;
  const mediaType = row.kind === "movie" ? "movie" : "tv";
  if (ref.mediaType !== mediaType) return null;
  if (fromSearch) return ref;
  const offered =
    row.candidates.some(
      (c) =>
        c.ref.mediaType === ref.mediaType &&
        c.ref.externalId === ref.externalId,
    ) ||
    (row.preselected?.mediaType === ref.mediaType &&
      row.preselected.externalId === ref.externalId);
  return offered ? ref : null;
}

// Confirma de uma vez todas as pendências de uma mesma série do arquivo (os
// episódios e o estado dela) com o título escolhido. Episódio que
// o título escolhido não tem vira ignorado; os demais são gravados com a data
// e a nota do arquivo, sem sobrescrever nada que a pessoa já tinha.
export async function confirmPendingGroup(
  deps: ImportDeps,
  user: AuthenticatedUser,
  params: {
    batch: ImportBatchRow;
    rows: readonly ImportPendingRow[];
    prepared: readonly Prepared[];
  },
): Promise<Result<{ confirmed: number; ignored: number }, ImportErrorCode>> {
  const { batch, rows, prepared } = params;
  if (rows.length === 0 || rows.length !== prepared.length) {
    return fail("INVALID_INPUT", "Grupo inválido.");
  }
  const titleId = prepared[0].titleId;
  if (!titleId || prepared.some((p) => p.kind === "movie")) {
    return fail("NOT_FOUND", "O catálogo não conhece esse título.");
  }
  const wanted = prepared.flatMap((p) =>
    p.kind === "episode" ? [{ season: p.season, number: p.number }] : [],
  );
  const found = await deps.imports.findEpisodeIds(titleId, wanted);
  const has = (p: Prepared) =>
    p.kind !== "episode" || found.has(`${p.season}:${p.number}`);
  const present = prepared.filter(has);
  if (present.length > 0) {
    const committed = await commitImport(deps, user, {
      batchId: batch.id,
      source: batch.source as ImportSource,
      fileFormat: batch.fileFormat,
      prepared: present,
      pending: [],
      skipped: 0,
      recordPending: false,
    });
    if (!committed.ok) return committed;
  }
  let ignored = 0;
  for (const [i, row] of rows.entries()) {
    const present_ = has(prepared[i]);
    if (!present_) ignored += 1;
    await deps.imports.setPendingResolution(
      user.id,
      row.id,
      present_ ? "confirmed" : "ignored",
    );
  }
  await deps.imports.addBatchCounts(user.id, batch.id, {
    imported: 0,
    merged: 0,
    ignored,
    unmatched: -rows.length,
  });
  return ok({ confirmed: rows.length - ignored, ignored });
}

// As pendências abertas que vieram da mesma série do arquivo, decididas juntas.
export function seriesGroupOf(
  row: ImportPendingRow,
  open: readonly ImportPendingRow[],
): ImportPendingRow[] {
  const key = seriesKeyOf(row);
  if (key === null) return [row];
  return open.filter(
    (p) => p.batchId === row.batchId && seriesKeyOf(p) === key,
  );
}
