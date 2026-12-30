import { describe, expect, it, vi } from "vitest";
import type { ImportItem } from "@/contracts/import";
import {
  applyAll,
  chunk,
  enqueueAll,
  groupBySeries,
  matchAll,
  previewAll,
  type ImportApi,
} from "./runner";

const movie = (n: number): ImportItem => ({
  kind: "movie",
  imdb: null,
  tvdb: null,
  title: `Filme ${n}`,
  year: 2000,
  releaseYear: 2000,
  watched: true,
  watchlist: false,
  watchedAt: null,
  precision: "unknown",
  halfStars: null,
});
const items = (n: number) => Array.from({ length: n }, (_, i) => movie(i));
const noop = { onProgress: () => {}, sleep: async () => {} };
const counts = { imported: 1, merged: 0, ignored: 0, unmatched: 0 };
const conflicts = {
  episodesAlreadyWatched: 0,
  moviesAlreadyWatched: 1,
  titlesAlreadyInLibrary: 0,
  ratingsKept: 0,
  statesKept: 0,
  datesFilled: 0,
  ratingsFilled: 0,
  seriesPromoted: 0,
  rewatchesAdded: 0,
};

function api(over: Partial<ImportApi> = {}): ImportApi {
  return {
    match: async (batch) => ({
      ok: true,
      value: batch.map(() => ({ status: "skipped", kind: "episode" })),
    }),
    preview: async () => ({ ok: true, value: { ...counts, conflicts } }),
    apply: async ({ batchId }) => ({
      ok: true,
      value: { batchId: batchId ?? "b1", ...counts },
    }),
    finish: async (batchId) => ({ ok: true, value: { batchId } }),
    ...over,
  };
}

describe("runner", () => {
  it("parte em lotes de 100", () => {
    expect(chunk(items(250)).map((c) => c.length)).toEqual([100, 100, 50]);
  });

  it("casa, soma a prévia e grava com o mesmo lote do início ao fim", async () => {
    const entries = await matchAll(items(150), api(), noop);
    expect(entries).toHaveLength(150);
    const preview = await previewAll(entries, api(), noop);
    expect(preview.imported).toBe(2);
    expect(preview.conflicts.moviesAlreadyWatched).toBe(2);
    const apply = vi.fn(api().apply);
    const out = await applyAll(
      entries,
      { source: "letterboxd", fileFormat: "letterboxd" },
      api({ apply }),
      noop,
    );
    expect(apply.mock.calls[0][0].batchId).toBeNull();
    expect(apply.mock.calls[1][0].batchId).toBe("b1");
    expect(out).toMatchObject({ batchId: "b1", imported: 2 });
  });

  it("espera e repete quando o servidor limita as chamadas", async () => {
    let calls = 0;
    const sleep = vi.fn(async () => {});
    const entries = await matchAll(
      items(3),
      api({
        match: async (batch) => {
          calls++;
          if (calls === 1) {
            return {
              ok: false,
              error: { code: "RATE_LIMITED", message: "devagar" },
            };
          }
          return {
            ok: true,
            value: batch.map(() => ({ status: "skipped", kind: "episode" })),
          };
        },
      }),
      { onProgress: () => {}, sleep },
    );
    expect(entries).toHaveLength(3);
    expect(sleep).toHaveBeenCalledTimes(1);
  });

  it("para em erro que não é de limite", async () => {
    await expect(
      matchAll(
        items(2),
        api({
          match: async () => ({
            ok: false,
            error: { code: "FEATURE_DISABLED", message: "x" },
          }),
        }),
        noop,
      ),
    ).rejects.toMatchObject({ code: "FEATURE_DISABLED" });
  });
});

describe("groupBySeries", () => {
  const ep = (series: number, n: number): ImportItem => ({
    kind: "episode",
    seriesTvdb: series,
    seriesTitle: null,
    episodeTvdb: null,
    season: 1,
    number: n,
    watchedAt: null,
    precision: "unknown",
    halfStars: null,
  });

  it("junta os episódios de cada série, sem perder itens", () => {
    const input = [ep(1, 1), ep(2, 1), ep(1, 2), movie(0), ep(2, 2)];
    const out = groupBySeries(input);
    expect(out).toHaveLength(input.length);
    const order = out.map((i) => (i.kind === "episode" ? i.seriesTvdb : 0));
    expect(order).toEqual([1, 1, 2, 2, 0]);
  });

  it("reduz as séries repetidas entre lotes", () => {
    // 3 séries intercaladas, 40 episódios cada, lotes de 10.
    const input: ImportItem[] = [];
    for (let n = 1; n <= 40; n++)
      for (const s of [1, 2, 3]) input.push(ep(s, n));
    const distinctPerBatch = (list: ImportItem[]) =>
      chunk(list, 10).reduce(
        (sum, b) =>
          sum +
          new Set(b.map((i) => (i.kind === "episode" ? i.seriesTvdb : 0))).size,
        0,
      );
    expect(distinctPerBatch(input)).toBe(36);
    expect(distinctPerBatch(groupBySeries(input))).toBeLessThanOrEqual(15);
  });
});

describe("enqueueAll (#580)", () => {
  it("envia os itens em partes e só então fecha o envio", async () => {
    const sent: number[] = [];
    const seal = vi.fn(async (batchId: string) => ({
      ok: true as const,
      value: { batchId },
    }));
    const batchId = await enqueueAll(
      items(150).map((item) => ({ item }) as never),
      { source: "tvtime", fileFormat: "tvtime_gdpr" },
      {
        start: async () => ({ ok: true, value: { batchId: "b" } }),
        chunk: async (input) => {
          expect(seal).not.toHaveBeenCalled();
          sent.push(input.position, input.entries.length);
          return { ok: true, value: null };
        },
        seal,
        cancel: vi.fn(),
      },
      noop,
    );
    expect(batchId).toBe("b");
    expect(sent).toEqual([0, 100, 1, 50]);
    expect(seal).toHaveBeenCalledWith("b");
  });

  it("cancela o envio aberto quando uma parte falha", async () => {
    const cancel = vi.fn(async () => ({ ok: true as const, value: null }));
    await expect(
      enqueueAll(
        items(1).map((item) => ({ item }) as never),
        { source: "tvtime", fileFormat: "tvtime_gdpr" },
        {
          start: async () => ({ ok: true, value: { batchId: "b" } }),
          chunk: async () => ({
            ok: false,
            error: { code: "INVALID_INPUT", message: "x" },
          }),
          seal: vi.fn(),
          cancel,
        },
        noop,
      ),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    expect(cancel).toHaveBeenCalledWith("b");
  });
});
