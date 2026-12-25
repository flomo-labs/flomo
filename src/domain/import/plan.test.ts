import { describe, expect, it } from "vitest";
import {
  episodeRef,
  planImport,
  resolveImportDate,
  type ResolvedDate,
  type Snapshot,
  type WatchedItem,
  type Target,
} from "./plan";

const BATCH = "batch-1";
const NO_DATE: ResolvedDate = { watchedAt: null, precision: "unknown" };
const day = (iso: string): ResolvedDate => ({
  watchedAt: new Date(iso),
  precision: "day",
});

function snap(over: Partial<Snapshot> = {}): Snapshot {
  return {
    watchedEpisodeIds: new Set(),
    watchedMovieTitleIds: new Set(),
    library: new Map(),
    ...over,
  };
}

const ep = (
  episodeId: string,
  over: Partial<Extract<Target, { kind: "episode" }>> = {},
): Target => ({
  kind: "episode",
  titleId: "s1",
  episodeId,
  date: NO_DATE,
  halfStars: null,
  ...over,
});
const movie = (
  titleId: string,
  over: Partial<Extract<Target, { kind: "movie" }>> = {},
): Target => ({
  kind: "movie",
  titleId,
  watched: true,
  watchlist: false,
  date: NO_DATE,
  halfStars: null,
  ...over,
});

describe("resolveImportDate", () => {
  const now = new Date("2026-12-06T12:00:00Z");
  it("mantém data válida e vira sem data o que não serve", () => {
    expect(resolveImportDate("2020-05-01T12:00:00.000Z", "day", now)).toEqual({
      watchedAt: new Date("2020-05-01T12:00:00.000Z"),
      precision: "day",
    });
    for (const [at, p] of [
      [null, "exact"],
      ["2020-05-01T12:00:00.000Z", "unknown"],
      ["lixo", "exact"],
      ["1899-01-01T00:00:00.000Z", "exact"],
      ["2027-01-01T00:00:00.000Z", "exact"],
    ] as const) {
      expect(resolveImportDate(at, p, now)).toEqual(NO_DATE);
    }
  });
});

describe("planImport: episódios", () => {
  it("episódio novo entra com progresso, histórico e série em Assistindo", () => {
    const plan = planImport(
      [ep("e1", { date: day("2020-01-01T12:00:00Z") })],
      snap(),
      BATCH,
    );
    expect(plan.progress).toEqual([
      {
        titleId: "s1",
        episodeId: "e1",
        watchedAt: new Date("2020-01-01T12:00:00Z"),
      },
    ]);
    expect(plan.events).toHaveLength(1);
    expect(plan.events[0].externalRef).toBe(episodeRef("e1"));
    expect(plan.libraryRows).toEqual([{ titleId: "s1", status: "watching" }]);
    expect(plan.seriesToSync).toEqual(["s1"]);
    expect(plan.imported).toBe(1);
  });

  it("episódio já visto não é alterado, mesmo com data e nota no arquivo", () => {
    const plan = planImport(
      [ep("e1", { date: day("2020-01-01T12:00:00Z"), halfStars: 8 })],
      snap({ watchedEpisodeIds: new Set(["e1"]) }),
      BATCH,
    );
    expect(plan.progress).toEqual([]);
    expect(plan.events).toEqual([]);
    expect(plan.ratings).toEqual([]);
    expect(plan.conflicts.episodesAlreadyWatched).toBe(1);
    expect(plan.conflicts.ratingsKept).toBe(1);
    expect(plan.imported).toBe(0);
  });

  it("reassistido vira um registro só, com a data mais antiga", () => {
    const plan = planImport(
      [
        ep("e1", { date: day("2021-01-01T12:00:00Z") }),
        ep("e1", { date: day("2019-01-01T12:00:00Z") }),
        ep("e1", { date: NO_DATE }),
      ],
      snap(),
      BATCH,
    );
    expect(plan.events).toHaveLength(1);
    expect(plan.events[0].watchedAt).toEqual(new Date("2019-01-01T12:00:00Z"));
  });

  it("data com dia vence sem data no mesmo item", () => {
    const plan = planImport(
      [
        ep("e1", { date: NO_DATE }),
        ep("e1", { date: day("2019-01-01T12:00:00Z") }),
      ],
      snap(),
      BATCH,
    );
    expect(plan.events[0].precision).toBe("day");
  });

  it("nota de episódio novo vai junto; sem data não vai para o progresso", () => {
    const plan = planImport([ep("e1", { halfStars: 9 })], snap(), BATCH);
    expect(plan.ratings).toEqual([
      { titleId: "s1", episodeId: "e1", halfStars: 9 },
    ]);
    expect(plan.progress[0].watchedAt).toBeNull();
  });
});

describe("planImport: estado da série", () => {
  it("usa o estado do arquivo em série nova", () => {
    const plan = planImport(
      [{ kind: "series", titleId: "s1", state: "paused" }, ep("e1")],
      snap(),
      BATCH,
    );
    expect(plan.libraryRows).toEqual([{ titleId: "s1", status: "paused" }]);
    expect(plan.seriesToSync).toEqual([]);
  });

  it("série só com estado, sem episódios, entra no estado do arquivo", () => {
    const plan = planImport(
      [{ kind: "series", titleId: "s1", state: "watchlist" }],
      snap(),
      BATCH,
    );
    expect(plan.libraryRows).toEqual([{ titleId: "s1", status: "watchlist" }]);
    expect(plan.imported).toBe(1);
  });

  it("nunca sobrescreve o estado de quem já tem a série", () => {
    const plan = planImport(
      [{ kind: "series", titleId: "s1", state: "dropped" }, ep("e1")],
      snap({
        library: new Map([["s1", { status: "watching", importBatchId: null }]]),
      }),
      BATCH,
    );
    expect(plan.libraryRows).toEqual([]);
    expect(plan.statusUpdates).toEqual([]);
    expect(plan.seriesToSync).toEqual([]);
    expect(plan.conflicts.statesKept).toBe(1);
    expect(plan.events).toHaveLength(1);
  });

  it("estado igual ao que a pessoa tem não é conflito", () => {
    const plan = planImport(
      [{ kind: "series", titleId: "s1", state: "paused" }],
      snap({
        library: new Map([["s1", { status: "paused", importBatchId: null }]]),
      }),
      BATCH,
    );
    expect(plan.conflicts.statesKept).toBe(0);
    expect(plan.conflicts.titlesAlreadyInLibrary).toBe(1);
  });

  it("o estado chega depois dos episódios no mesmo lote e ainda vale", () => {
    const plan = planImport(
      [{ kind: "series", titleId: "s1", state: "dropped" }],
      snap({
        library: new Map([
          ["s1", { status: "watching", importBatchId: BATCH }],
        ]),
      }),
      BATCH,
    );
    expect(plan.statusUpdates).toEqual([
      expect.objectContaining({ titleId: "s1", status: "dropped" }),
    ]);
  });
});

describe("planImport: filmes", () => {
  it("filme visto novo entra em Assistido, com nota", () => {
    const plan = planImport(
      [movie("m1", { halfStars: 7, date: day("2020-01-01T12:00:00Z") })],
      snap(),
      BATCH,
    );
    expect(plan.libraryRows).toEqual([{ titleId: "m1", status: "watched" }]);
    expect(plan.events[0].externalRef).toBe("mv:m1");
    expect(plan.ratings).toEqual([
      { titleId: "m1", episodeId: null, halfStars: 7 },
    ]);
  });

  it("filme já visto não muda, nem a nota", () => {
    const plan = planImport(
      [movie("m1", { halfStars: 7 })],
      snap({ watchedMovieTitleIds: new Set(["m1"]) }),
      BATCH,
    );
    expect(plan.events).toEqual([]);
    expect(plan.ratings).toEqual([]);
    expect(plan.conflicts.moviesAlreadyWatched).toBe(1);
    expect(plan.conflicts.ratingsKept).toBe(1);
  });

  it("filme em Quero ver que o arquivo traz como visto vai para Assistido", () => {
    const plan = planImport(
      [movie("m1")],
      snap({
        library: new Map([
          ["m1", { status: "watchlist", importBatchId: null }],
        ]),
      }),
      BATCH,
    );
    expect(plan.libraryRows).toEqual([]);
    expect(plan.statusUpdates).toEqual([
      expect.objectContaining({ titleId: "m1", status: "watched" }),
    ]);
  });

  it("só quero ver: entra em Quero ver e não mexe em quem já tem", () => {
    const fresh = planImport(
      [movie("m1", { watched: false, watchlist: true })],
      snap(),
      BATCH,
    );
    expect(fresh.libraryRows).toEqual([{ titleId: "m1", status: "watchlist" }]);
    const existing = planImport(
      [movie("m1", { watched: false, watchlist: true })],
      snap({
        library: new Map([["m1", { status: "watched", importBatchId: null }]]),
      }),
      BATCH,
    );
    expect(existing.libraryRows).toEqual([]);
    expect(existing.statusUpdates).toEqual([]);
  });
});

describe("planImport: prévia com título fora do catálogo", () => {
  it("conta como novo e não grava nada", () => {
    const plan = planImport(
      [
        ep("e1", { titleId: null, episodeId: null }),
        movie("m1", { titleId: null }),
      ],
      snap(),
      BATCH,
    );
    expect(plan.imported).toBe(2);
    expect(plan.events).toEqual([]);
  });
});

describe("planImport: só acrescenta ou melhora (#584)", () => {
  const item = (over: Partial<WatchedItem> = {}): WatchedItem => ({
    dateMissing: true,
    undatedEventId: "ev1",
    records: [{ watchedAt: null, precision: "unknown" }],
    externalRefs: [],
    hasRating: false,
    batchId: null,
    ...over,
  });
  const watched = (details: Record<string, WatchedItem>) =>
    snap({
      watchedEpisodeIds: new Set(Object.keys(details).map((k) => k.slice(3))),
      watchedDetails: new Map(Object.entries(details)),
    });

  it("episódio visto sem data e sem nota ganha os do arquivo", () => {
    const plan = planImport(
      [ep("e1", { date: day("2020-05-01T12:00:00Z"), halfStars: 8 })],
      watched({ "ep:e1": item() }),
      BATCH,
    );
    expect(plan.dateFills).toEqual([
      {
        titleId: "s1",
        episodeId: "e1",
        eventId: "ev1",
        watchedAt: new Date("2020-05-01T12:00:00Z"),
        precision: "day",
      },
    ]);
    expect(plan.events).toEqual([]);
    expect(plan.progressAdvances).toEqual([
      {
        titleId: "s1",
        episodeId: "e1",
        watchedAt: new Date("2020-05-01T12:00:00Z"),
      },
    ]);
    expect(plan.ratingFills).toEqual([
      { titleId: "s1", episodeId: "e1", halfStars: 8 },
    ]);
    expect(plan.conflicts).toMatchObject({
      datesFilled: 1,
      ratingsFilled: 1,
      ratingsKept: 0,
      episodesAlreadyWatched: 1,
    });
  });

  it("data e nota que a pessoa já tem não mudam", () => {
    const plan = planImport(
      [ep("e1", { date: day("2020-05-01T12:00:00Z"), halfStars: 8 })],
      watched({
        "ep:e1": item({ dateMissing: false, hasRating: true }),
      }),
      BATCH,
    );
    expect(plan.dateFills).toEqual([]);
    expect(plan.ratingFills).toEqual([]);
    expect(plan.conflicts.ratingsKept).toBe(1);
  });

  it("arquivo sem data real não preenche data", () => {
    const plan = planImport(
      [ep("e1", { date: NO_DATE })],
      watched({ "ep:e1": item() }),
      BATCH,
    );
    expect(plan.dateFills).toEqual([]);
  });

  it("item criado por este mesmo lote não é preenchido (vale o primeiro)", () => {
    const plan = planImport(
      [ep("e1", { date: day("2020-05-01T12:00:00Z"), halfStars: 8 })],
      watched({ "ep:e1": item({ batchId: BATCH }) }),
      BATCH,
    );
    expect(plan.dateFills).toEqual([]);
    expect(plan.ratingFills).toEqual([]);
  });

  it("filme visto sem data e sem nota ganha os do arquivo", () => {
    const plan = planImport(
      [movie("m1", { date: day("2019-01-02T12:00:00Z"), halfStars: 6 })],
      snap({
        watchedMovieTitleIds: new Set(["m1"]),
        watchedDetails: new Map([["mv:m1", item()]]),
      }),
      BATCH,
    );
    expect(plan.dateFills[0]).toMatchObject({
      episodeId: null,
    });
    expect(plan.progressAdvances).toEqual([]);
    expect(plan.ratingFills).toEqual([
      { titleId: "m1", episodeId: null, halfStars: 6 },
    ]);
  });

  it.each([
    ["watchlist", true],
    ["paused", false],
    ["dropped", false],
    ["watching", false],
    ["watched", false],
  ] as const)("série em %s com episódios novos: sobe = %s", (status, up) => {
    const plan = planImport(
      [ep("e9")],
      snap({
        library: new Map([["s1", { status, importBatchId: null }]]),
      }),
      BATCH,
    );
    expect(plan.promotedSeries).toEqual(up ? ["s1"] : []);
    expect(plan.seriesToSync).toEqual(up ? ["s1"] : []);
    expect(plan.conflicts.seriesPromoted).toBe(up ? 1 : 0);
  });

  it("série em Quero ver sem episódios novos continua em Quero ver", () => {
    const plan = planImport(
      [{ kind: "series", titleId: "s1", state: "watchlist" }],
      snap({
        library: new Map([
          ["s1", { status: "watchlist", importBatchId: null }],
        ]),
      }),
      BATCH,
    );
    expect(plan.promotedSeries).toEqual([]);
  });
});
