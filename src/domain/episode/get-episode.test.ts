import { describe, expect, it } from "vitest";
import { getEpisodeView } from "./get-episode";
import type { EpisodeDeps, EpisodeDetail, EpisodeUserState } from "./ports";

const EP = "22222222-2222-4222-8222-222222222222";
const USER = { id: "11111111-1111-4111-8111-111111111111" };

const detail: EpisodeDetail = {
  id: EP,
  seasonNumber: 1,
  episodeNumber: 2,
  name: "Dois",
  overview: null,
  airDate: "2020-01-02",
  runtime: 40,
  stillPath: "/still.jpg",
  title: { id: "t1", mediaType: "tv", title: "Série", posterPath: null },
  previous: { id: "p", seasonNumber: 1, episodeNumber: 1, name: "Um" },
  next: null,
};

function deps(opts: {
  found?: boolean;
  state?: EpisodeUserState;
  groups?: { episodeId: string; average: number; count: number }[];
}): EpisodeDeps & { stateCalls: number } {
  const d = {
    stateCalls: 0,
    episodes: {
      async findDetail(id: string) {
        return opts.found === false || id !== EP ? null : detail;
      },
      async getUserState() {
        d.stateCalls += 1;
        return (
          opts.state ?? {
            watched: false,
            records: [],
            rounds: [],
            halfStars: null,
          }
        );
      },
    },
    ratings: {
      async summarizeEpisodes() {
        return opts.groups ?? [];
      },
    },
  };
  return d;
}

describe("getEpisodeView", () => {
  it("recusa id inválido", async () => {
    const r = await getEpisodeView(deps({}), USER, { episodeId: "x" });
    expect(r).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
  });

  it("devolve EPISODE_NOT_FOUND para episódio inexistente", async () => {
    const r = await getEpisodeView(deps({}), USER, {
      episodeId: "33333333-3333-4333-8333-333333333333",
    });
    expect(r).toMatchObject({
      ok: false,
      error: { code: "EPISODE_NOT_FOUND" },
    });
  });

  it("visitante recebe catálogo e média, sem estado do usuário", async () => {
    const d = deps({ groups: [{ episodeId: EP, average: 8, count: 3 }] });
    const r = await getEpisodeView(d, null, { episodeId: EP });
    expect(r.ok && r.value.user).toBeNull();
    expect(r.ok && r.value.average).toEqual({ average: 8, count: 3 });
    expect(d.stateCalls).toBe(0);
  });

  it("usuário recebe o próprio estado; média ignora outros episódios", async () => {
    const state: EpisodeUserState = {
      watched: true,
      records: [],
      rounds: [],
      halfStars: 9,
    };
    const r = await getEpisodeView(
      deps({ state, groups: [{ episodeId: "outro", average: 2, count: 5 }] }),
      USER,
      { episodeId: EP },
    );
    expect(r.ok && r.value.user).toEqual(state);
    expect(r.ok && r.value.average).toBeNull();
  });
});
