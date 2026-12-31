import { describe, expect, it, vi } from "vitest";
import type { ImportEntry } from "@/contracts/import";
import { fakeDeps } from "../catalog/test-fakes";
import type { LibraryRepository } from "../library/ports";
import {
  commitImport,
  confirmPendingGroup,
  seriesGroupOf,
  finishImport,
  pickCandidate,
  prepareTargets,
  previewImport,
  resolvedFromPending,
  splitEntries,
  undoImport,
  type ImportDeps,
} from "./apply";
import type {
  ImportBatchRow,
  ImportPendingRow,
  ImportRepository,
  NewImportRating,
} from "./ports";

const USER = { id: "u1" };
const NOW = new Date("2026-12-06T12:00:00Z");
const SHOW = { mediaType: "tv", externalId: "1399" } as const;

const epItem = (over = {}): ImportEntry["item"] => ({
  kind: "episode",
  seriesTvdb: 121361,
  seriesTitle: "Game of Thrones",
  episodeTvdb: 3254641,
  season: 1,
  number: 1,
  watchedAt: "2020-01-01T12:00:00.000Z",
  precision: "day",
  halfStars: 8,
  ...over,
});

const matchedEp = (over = {}): ImportEntry => ({
  item: epItem(),
  match: {
    status: "matched",
    kind: "episode",
    show: SHOW,
    season: 1,
    number: 1,
    ...over,
  },
});

function batchRow(over: Partial<ImportBatchRow> = {}): ImportBatchRow {
  return {
    id: "b1",
    source: "tvtime",
    fileFormat: "tvtime_gdpr",
    status: "applying",
    importedCount: 0,
    mergedCount: 0,
    ignoredCount: 0,
    unmatchedCount: 0,
    createdAt: NOW,
    finishedAt: null,
    undoneAt: null,
    ...over,
  };
}

function fakeImports(over: Partial<ImportRepository> = {}) {
  const calls = {
    progress: [] as unknown[],
    events: [] as unknown[],
    pending: [] as unknown[],
    counts: [] as unknown[],
    library: [] as unknown[],
  };
  const repo: ImportRepository = {
    createBatch: vi.fn(async () => "b1"),
    lockBatch: vi.fn(async () => batchRow()),
    addBatchCounts: vi.fn(async (_u, _b, c) => void calls.counts.push(c)),
    finishBatch: vi.fn(async () => {}),
    listPendingBatchIds: vi.fn(async () => []),
    listBatches: vi.fn(async () => []),
    purgeUndoData: vi.fn(async () => {}),
    countBatchesSince: vi.fn(async () => 0),
    findEpisodeIds: vi.fn(async () => new Map([["1:1", "ep-1"]])),
    findWatchedEpisodeIds: vi.fn(async () => new Set<string>()),
    findWatchedMovieTitleIds: vi.fn(async () => new Set<string>()),
    findLibraryEntries: vi.fn(async () => new Map()),
    findWatchedDetails: vi.fn(async () => new Map()),
    fillEventDate: vi.fn(async () => true),
    advanceProgressDate: vi.fn(async () => ({ previous: null })),
    recordChanges: vi.fn(async () => {}),
    insertLibraryEntries: vi.fn(
      async (_u, _b, rows) => void calls.library.push(...rows),
    ),
    updateLibraryStatus: vi.fn(async () => {}),
    insertProgress: vi.fn(
      async (_u, _b, rows) => void calls.progress.push(...rows),
    ),
    insertEvents: vi.fn(
      async (_u, _b, _s, ev) => void calls.events.push(...ev),
    ),
    insertRatingsIfAbsent: vi.fn(
      async (_u: string, rows: readonly NewImportRating[]) =>
        new Set(
          rows.map((r) =>
            r.episodeId ? `ep:${r.episodeId}` : `mv:${r.titleId}`,
          ),
        ),
    ),
    insertPending: vi.fn(
      async (_u, _b, rows) => void calls.pending.push(...rows),
    ),
    listPending: vi.fn(async () => []),
    findPending: vi.fn(async () => null),
    setPendingResolution: vi.fn(async () => {}),
    undoBatch: vi.fn(async () => 3),
    ...over,
  };
  return { repo, calls };
}

function deps(imports: ImportRepository): ImportDeps {
  const library = {
    getSeriesProgress: vi.fn(async () => ({
      catalogStatus: "returning" as const,
      released: 10,
      watched: 1,
    })),
    upsertTitleStatus: vi.fn(async () => {}),
  } as unknown as LibraryRepository;
  return { imports, library, now: () => NOW };
}

const prepared = (over = {}) => ({
  kind: "episode" as const,
  show: SHOW,
  seriesTvdb: 121361 as number | null,
  season: 1,
  number: 1,
  watchedAt: "2020-01-01T12:00:00.000Z",
  precision: "day" as const,
  halfStars: 8,
  rawTitle: "Game of Thrones",
  titleId: "t1",
  ...over,
});

const params = (over = {}) => ({
  batchId: null,
  source: "tvtime" as const,
  fileFormat: "tvtime_gdpr",
  prepared: [prepared()],
  pending: [],
  skipped: 0,
  ...over,
});

describe("splitEntries", () => {
  it("separa casados, pendentes e descartados", () => {
    const r = splitEntries([
      matchedEp(),
      {
        item: epItem({ number: 2 }),
        match: {
          status: "unmatched",
          kind: "episode",
          reason: "no_match",
          candidates: [],
          preselected: null,
        },
      },
      {
        item: epItem({ season: 0 }),
        match: { status: "skipped", kind: "episode" },
      },
    ]);
    expect(r.ok && r.value.resolved).toHaveLength(1);
    expect(r.ok && r.value.pending).toHaveLength(1);
    expect(r.ok && r.value.skipped).toBe(1);
    if (r.ok) {
      expect(r.value.pending[0]).toMatchObject({
        kind: "episode",
        rawTitle: "Game of Thrones",
        seasonNumber: 1,
        episodeNumber: 2,
        ratingHalfStars: 8,
        watchedAtPrecision: "day",
      });
    }
  });

  it("recusa casamento de outro tipo", () => {
    const r = splitEntries([
      {
        item: epItem(),
        match: {
          status: "matched",
          kind: "movie",
          ref: { mediaType: "movie", externalId: "1" },
        },
      },
    ]);
    expect(r.ok).toBe(false);
  });
});

describe("prepareTargets", () => {
  it("título que o provedor não conhece vira pendência", async () => {
    const { deps: catalog } = fakeDeps({
      provider: { fetchTitle: vi.fn(async () => null) },
    });
    const split = splitEntries([matchedEp()]);
    if (!split.ok) throw new Error("x");
    const r = await prepareTargets(catalog, split.value.resolved, true);
    expect(r.ok && r.value.prepared).toEqual([]);
    expect(r.ok && r.value.pending).toHaveLength(1);
  });

  it("a prévia não chama o provedor", async () => {
    const { deps: catalog, provider } = fakeDeps();
    const split = splitEntries([matchedEp()]);
    if (!split.ok) throw new Error("x");
    const r = await prepareTargets(catalog, split.value.resolved, false);
    expect(provider.fetchTitle).not.toHaveBeenCalled();
    expect(r.ok && r.value.prepared[0].titleId).toBeNull();
  });

  it("catálogo fora do ar derruba o lote todo", async () => {
    const { CatalogUnavailableError } = await import("../catalog/ports");
    const { deps: catalog } = fakeDeps({
      provider: {
        fetchTitle: vi.fn(async () => {
          throw new CatalogUnavailableError("fora");
        }),
      },
    });
    const split = splitEntries([matchedEp()]);
    if (!split.ok) throw new Error("x");
    const r = await prepareTargets(catalog, split.value.resolved, true);
    expect(!r.ok && r.error.code).toBe("CATALOG_UNAVAILABLE");
  });
});

describe("commitImport", () => {
  it("recusa uma nova importação acima do teto diário", async () => {
    const { repo } = fakeImports({
      countBatchesSince: vi.fn(async () => 5),
    });
    const r = await commitImport(deps(repo), USER, params());
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("DAILY_LIMIT");
    expect(repo.createBatch).not.toHaveBeenCalled();
  });

  it("cria o lote, grava e soma os contadores", async () => {
    const { repo, calls } = fakeImports();
    const r = await commitImport(deps(repo), USER, params());
    expect(r.ok && r.value).toMatchObject({
      batchId: "b1",
      imported: 1,
      merged: 0,
      unmatched: 0,
    });
    expect(repo.createBatch).toHaveBeenCalledWith(
      "u1",
      "tvtime",
      "tvtime_gdpr",
    );
    expect(calls.progress).toHaveLength(1);
    expect(calls.events[0]).toMatchObject({
      externalRef: "ep:ep-1",
      halfStars: 8,
    });
    expect(calls.counts[0]).toEqual({
      imported: 1,
      merged: 0,
      ignored: 0,
      unmatched: 0,
    });
  });

  it("reimportar não grava de novo: tudo vira 'já existia'", async () => {
    const { repo, calls } = fakeImports({
      findWatchedEpisodeIds: vi.fn(async () => new Set(["ep-1"])),
    });
    const r = await commitImport(deps(repo), USER, params({ batchId: "b1" }));
    expect(r.ok && r.value).toMatchObject({ imported: 0, merged: 1 });
    expect(calls.progress).toEqual([]);
    expect(calls.events).toEqual([]);
    expect(repo.insertRatingsIfAbsent).toHaveBeenCalledWith("u1", []);
  });

  it("nota que já existia não é marcada no histórico (desfazer não a apaga)", async () => {
    const { repo, calls } = fakeImports({
      insertRatingsIfAbsent: vi.fn(async () => new Set<string>()),
    });
    await commitImport(deps(repo), USER, params());
    expect(calls.events[0]).toMatchObject({ halfStars: null });
  });

  it("episódio que o catálogo não tem é ignorado, nunca vira pendência da série", async () => {
    const { repo, calls } = fakeImports({
      findEpisodeIds: vi.fn(async () => new Map()),
    });
    const r = await commitImport(deps(repo), USER, params());
    expect(r.ok && r.value.unmatched).toBe(0);
    expect(r.ok && r.value.ignored).toBe(1);
    expect(calls.pending).toEqual([]);
    expect(calls.progress).toEqual([]);
  });

  it("confirmação de pendência não cria outra pendência", async () => {
    const { repo, calls } = fakeImports({
      findEpisodeIds: vi.fn(async () => new Map()),
    });
    const r = await commitImport(
      deps(repo),
      USER,
      params({ batchId: "b1", recordPending: false }),
    );
    expect(!r.ok && r.error.code).toBe("NOT_FOUND");
    expect(calls.pending).toEqual([]);
  });

  it("recusa lote de outra pessoa, desfeito ou de outra origem", async () => {
    const none = fakeImports({ lockBatch: vi.fn(async () => null) });
    const a = await commitImport(
      deps(none.repo),
      USER,
      params({ batchId: "b1" }),
    );
    expect(!a.ok && a.error.code).toBe("BATCH_NOT_FOUND");
    const undone = fakeImports({
      lockBatch: vi.fn(async () => batchRow({ status: "undone" })),
    });
    const b = await commitImport(
      deps(undone.repo),
      USER,
      params({ batchId: "b1" }),
    );
    expect(!b.ok && b.error.code).toBe("BATCH_UNDONE");
    const other = fakeImports({
      lockBatch: vi.fn(async () => batchRow({ source: "letterboxd" })),
    });
    const c = await commitImport(
      deps(other.repo),
      USER,
      params({ batchId: "b1" }),
    );
    expect(!c.ok && c.error.code).toBe("INVALID_INPUT");
  });
});

describe("lote concluído e pendências sem casamento", () => {
  it("lote concluído só aceita a confirmação de pendência", async () => {
    const closed = fakeImports({
      lockBatch: vi.fn(async () => batchRow({ status: "applied" })),
    });
    const a = await commitImport(
      deps(closed.repo),
      USER,
      params({ batchId: "b1" }),
    );
    expect(!a.ok && a.error.code).toBe("BATCH_CLOSED");
    const b = await commitImport(
      deps(closed.repo),
      USER,
      params({ batchId: "b1", recordPending: false }),
    );
    expect(b.ok).toBe(true);
  });

  it("episódio de série que o provedor não conhece vai para a fila sem oferecer a série", async () => {
    const { deps: catalog } = fakeDeps({
      provider: { fetchTitle: vi.fn(async () => null) },
    });
    const split = splitEntries([matchedEp()]);
    if (!split.ok) throw new Error("x");
    const r = await prepareTargets(catalog, split.value.resolved, true);
    expect(r.ok && r.value.pending[0]).toMatchObject({
      kind: "episode",
      candidates: [],
      preselected: null,
      seasonNumber: 1,
    });
  });

  it("série sem estado que não casou não vai para a fila", () => {
    const r = splitEntries([
      {
        item: { kind: "series", tvdb: 1, title: "X", state: null },
        match: {
          status: "unmatched",
          kind: "series",
          reason: "no_match",
          candidates: [],
          preselected: null,
        },
      },
    ]);
    expect(r.ok && r.value.pending).toEqual([]);
    expect(r.ok && r.value.skipped).toBe(1);
  });
});

describe("previewImport", () => {
  it("só lê: nada é gravado", async () => {
    const { repo, calls } = fakeImports({
      findWatchedEpisodeIds: vi.fn(async () => new Set(["ep-1"])),
    });
    const r = await previewImport(deps(repo), USER, [prepared()], 2, 1);
    expect(r).toMatchObject({
      imported: 0,
      merged: 1,
      ignored: 1,
      unmatched: 2,
    });
    expect(r.conflicts.ratingsKept).toBe(1);
    expect(calls.progress).toEqual([]);
    expect(repo.createBatch).not.toHaveBeenCalled();
  });
});

describe("finishImport e undoImport", () => {
  it("conclui o lote em andamento", async () => {
    const { repo } = fakeImports();
    await finishImport(deps(repo), USER, "b1");
    expect(repo.finishBatch).toHaveBeenCalled();
  });

  it("desfaz uma vez só", async () => {
    const { repo } = fakeImports();
    const r = await undoImport(deps(repo), USER, "b1", NOW);
    expect(r.ok && r.value.removed).toBe(3);
    const done = fakeImports({
      lockBatch: vi.fn(async () => batchRow({ status: "undone" })),
    });
    const again = await undoImport(deps(done.repo), USER, "b1", NOW);
    expect(!again.ok && again.error.code).toBe("BATCH_UNDONE");
    expect(done.repo.undoBatch).not.toHaveBeenCalled();
  });
});

describe("pendências", () => {
  const row: ImportPendingRow = {
    id: "p1",
    batchId: "b1",
    kind: "movie",
    rawTitle: "Filme",
    seriesTvdb: null,
    year: 2010,
    seasonNumber: null,
    episodeNumber: null,
    reason: "ambiguous",
    resolution: "pending",
    watchedAt: new Date("2020-01-01T12:00:00Z"),
    watchedAtPrecision: "day",
    ratingHalfStars: 9,
    extraWatches: null,
    watched: true,
    watchlist: false,
    seriesState: null,
    candidates: [
      {
        ref: { mediaType: "movie", externalId: "10" },
        title: "A",
        releaseDate: "2010-01-01",
      },
      {
        ref: { mediaType: "movie", externalId: "11" },
        title: "B",
        releaseDate: "2011-01-01",
      },
    ],
    preselected: { mediaType: "movie", externalId: "10" },
  };

  it("escolhe o informado ou o pré-selecionado, só entre os oferecidos", () => {
    expect(pickCandidate(row, undefined)).toEqual(row.preselected);
    expect(
      pickCandidate(row, { mediaType: "movie", externalId: "11" }),
    ).toEqual({
      mediaType: "movie",
      externalId: "11",
    });
    expect(
      pickCandidate(row, { mediaType: "movie", externalId: "99" }),
    ).toBeNull();
    expect(
      pickCandidate(row, { mediaType: "tv", externalId: "10" }),
    ).toBeNull();
    expect(pickCandidate({ ...row, preselected: null }, undefined)).toBeNull();
  });

  it("título da busca vale fora dos candidatos, mas só do tipo certo e nunca sem escolha", () => {
    expect(
      pickCandidate(row, { mediaType: "movie", externalId: "99" }, true),
    ).toEqual({ mediaType: "movie", externalId: "99" });
    expect(
      pickCandidate(row, { mediaType: "tv", externalId: "99" }, true),
    ).toBeNull();
    // sem título, não cai no pré-selecionado
    expect(pickCandidate(row, undefined, true)).toBeNull();
  });

  it("reconstrói o item com data e nota do arquivo", () => {
    expect(resolvedFromPending(row, row.preselected!)).toMatchObject({
      kind: "movie",
      watched: true,
      halfStars: 9,
      precision: "day",
      watchedAt: "2020-01-01T12:00:00.000Z",
      year: 2010,
    });
  });
});

describe("confirmar a série do arquivo de uma vez", () => {
  const epRow = (id: string, over: Partial<ImportPendingRow> = {}) =>
    ({
      id,
      batchId: "b1",
      kind: "episode",
      rawTitle: "Game of Thrones",
      seriesTvdb: 121361,
      year: null,
      seasonNumber: 1,
      episodeNumber: 1,
      reason: "no_match",
      resolution: "pending",
      watchedAt: null,
      watchedAtPrecision: null,
      ratingHalfStars: null,
      watched: null,
      watchlist: null,
      seriesState: null,
      candidates: [],
      preselected: null,
      ...over,
    }) as ImportPendingRow;

  it("junta episódios e estado da série pelo id, sem misturar homônimas", () => {
    const a = epRow("a");
    const open = [
      a,
      epRow("b", { episodeNumber: 2 }),
      epRow("c", { seriesTvdb: 999 }),
      epRow("d", { kind: "movie", seriesTvdb: null }),
      epRow("e", { kind: "series", seriesState: "paused" }),
    ];
    expect(seriesGroupOf(a, open).map((r) => r.id)).toEqual(["a", "b", "e"]);
    expect(seriesGroupOf(open[3], open)).toEqual([open[3]]);
  });

  it("linha antiga, sem id, junta só os episódios pelo nome", () => {
    const old = { seriesTvdb: null };
    const open = [
      epRow("a", old),
      epRow("b", old),
      epRow("c", { ...old, rawTitle: "Outra" }),
      epRow("d", { ...old, kind: "series" }),
    ];
    expect(seriesGroupOf(open[0], open).map((r) => r.id)).toEqual(["a", "b"]);
    expect(seriesGroupOf(open[3], open)).toEqual([open[3]]);
  });

  it("grava o que o título tem e ignora o que ele não tem", async () => {
    const { repo, calls } = fakeImports({
      findEpisodeIds: vi.fn(async () => new Map([["1:1", "ep-1"]])),
    });
    const rows = [epRow("a"), epRow("b", { episodeNumber: 2 })];
    const r = await confirmPendingGroup(deps(repo), USER, {
      batch: batchRow(),
      rows,
      prepared: [prepared(), prepared({ number: 2 })],
    });
    expect(r.ok && r.value).toEqual({ confirmed: 1, ignored: 1 });
    expect(calls.progress).toHaveLength(1);
    expect(repo.setPendingResolution).toHaveBeenCalledWith(
      "u1",
      "a",
      "confirmed",
    );
    expect(repo.setPendingResolution).toHaveBeenCalledWith(
      "u1",
      "b",
      "ignored",
    );
  });

  it("recusa grupo sem título no catálogo", async () => {
    const { repo } = fakeImports();
    const r = await confirmPendingGroup(deps(repo), USER, {
      batch: batchRow(),
      rows: [epRow("a")],
      prepared: [prepared({ titleId: null })],
    });
    expect(!r.ok && r.error.code).toBe("NOT_FOUND");
    expect(repo.setPendingResolution).not.toHaveBeenCalled();
  });
});
