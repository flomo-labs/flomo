import { describe, expect, it } from "vitest";
import {
  markEpisodeWatched,
  markSeasonWatched,
  unmarkEpisodeWatched,
} from "./mark-watched";
import {
  cancelSeriesRound,
  currentRound,
  startSeriesRound,
  watchedInRound,
} from "./rounds";
import { createFakeLibrary, type FakeEpisode, USER } from "./test-fakes";

const SERIES = "22222222-2222-4222-8222-222222222222";
const EP1 = "33333333-3333-4333-8333-333333333331";
const EP2 = "33333333-3333-4333-8333-333333333332";

const episode = (id: string, episodeNumber: number): FakeEpisode => ({
  id,
  titleId: SERIES,
  seasonNumber: 1,
  episodeNumber,
  airDate: "2020-01-01",
});

async function finished() {
  const library = createFakeLibrary({
    titles: { [SERIES]: "tv" },
    episodes: [episode(EP1, 1), episode(EP2, 2)],
    titleStatus: { [SERIES]: "ended" },
  });
  await markSeasonWatched(library.deps, USER, {
    titleId: SERIES,
    seasonNumber: 1,
    when: { kind: "unknown" },
  });
  return library;
}

const start = (l: Awaited<ReturnType<typeof finished>>) =>
  startSeriesRound(l.deps, USER, { titleId: SERIES });

describe("rodadas de reassistir", () => {
  it("começa a 2ª vez e a série volta a Assistindo", async () => {
    const l = await finished();
    expect(l.status(SERIES)).toBe("watched");

    expect(await start(l)).toEqual({
      ok: true,
      value: { number: 2, previous: { status: "watched", hidden: false } },
    });
    expect(l.status(SERIES)).toBe("watching");
    expect(l.events).toHaveLength(2);
  });

  it("recusa com episódio lançado por ver", async () => {
    const l = await finished();
    await start(l);
    expect(await start(l)).toMatchObject({
      ok: false,
      error: { code: "ROUND_NOT_AVAILABLE" },
    });
  });

  it("marcar na rodada grava registro novo e completa a série", async () => {
    const l = await finished();
    await start(l);
    for (const episodeId of [EP1, EP2]) {
      const marked = await markEpisodeWatched(l.deps, USER, { episodeId });
      expect(marked).toMatchObject({ ok: true, value: { marked: true } });
    }
    expect(l.events).toHaveLength(4);
    expect(l.status(SERIES)).toBe("watched");
    expect(await start(l)).toMatchObject({ ok: true, value: { number: 3 } });
  });

  it("desmarcar na rodada não apaga a primeira vez", async () => {
    const l = await finished();
    await start(l);
    const removed = () =>
      unmarkEpisodeWatched(l.deps, USER, { episodeId: EP1 });
    expect(await removed()).toEqual({ ok: true, value: { removed: false } });

    await markEpisodeWatched(l.deps, USER, { episodeId: EP1 });
    expect(await removed()).toEqual({ ok: true, value: { removed: true } });
    expect(l.events).toHaveLength(2);
    expect(l.status(SERIES)).toBe("watching");
  });

  it("desfaz a rodada só enquanto nada foi marcado nela", async () => {
    const l = await finished();
    await start(l);
    const cancel = () => cancelSeriesRound(l.deps, USER, { titleId: SERIES });
    expect(await cancel()).toEqual({ ok: true, value: { removed: true } });
    expect(l.status(SERIES)).toBe("watched");

    await start(l);
    await markEpisodeWatched(l.deps, USER, { episodeId: EP1 });
    expect(await cancel()).toMatchObject({
      ok: false,
      error: { code: "ROUND_HAS_RECORDS" },
    });
  });

  it("separa os vistos de cada rodada", async () => {
    const l = await finished();
    await start(l);
    await markEpisodeWatched(l.deps, USER, { episodeId: EP2 });
    const state = await l.deps.library.getTitleState(USER.id, SERIES);
    const ids = (round?: number) =>
      watchedInRound(state, round)
        .map((w) => w.episodeId)
        .sort();

    expect(currentRound(state)).toBe(2);
    expect(ids()).toEqual([EP2]);
    expect(ids(1)).toEqual([EP1, EP2]);
  });
});
