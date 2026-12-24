import { describe, expect, it } from "vitest";
import { storyDateLabel } from "./date-label";
import { getStoryCard } from "./get-story-card";
import type { StoryDeps, StoryWatch } from "./ports";

const USER = { id: "11111111-1111-4111-8111-111111111111" };
const MOVIE = "22222222-2222-4222-8222-222222222222";
const EPISODE = "33333333-3333-4333-8333-333333333333";
const NOW = new Date("2026-12-22T15:00:00Z");
const OPTIONS = { model: "holofote", showRating: true, showDate: true };

function deps(watch: StoryWatch | null): StoryDeps & { targets: unknown[] } {
  const targets: unknown[] = [];
  return {
    targets,
    now: () => NOW,
    story: {
      async findProfile() {
        return { handle: "maria.souza", displayName: "Maria", avatarUrl: null };
      },
      async findMovie(id) {
        return id === MOVIE
          ? { title: "Filme", posterPath: "/p.jpg", releaseDate: "2024-11-07" }
          : null;
      },
      async findEpisode(id) {
        return id === EPISODE
          ? {
              title: "Série",
              posterPath: null,
              seasonNumber: 2,
              episodeNumber: 10,
              name: "Fim",
            }
          : null;
      },
      async findWatch(_userId, target) {
        targets.push(target);
        return watch;
      },
    },
  };
}

const WATCH: StoryWatch = {
  watchedAt: new Date("2026-12-10T15:00:00Z"),
  precision: "exact",
  halfStars: 9,
};

describe("getStoryCard", () => {
  it("monta o filme assistido com ano, nota e data", async () => {
    const r = await getStoryCard(deps(WATCH), USER, {
      ...OPTIONS,
      titleId: MOVIE,
    });
    expect(r).toMatchObject({
      ok: true,
      value: {
        kind: "movie",
        year: "2024",
        halfStars: 9,
        watchedLabel: "10 dez.",
      },
    });
  });

  it("monta o episódio e olha o histórico do episódio", async () => {
    const d = deps(WATCH);
    const r = await getStoryCard(d, USER, { ...OPTIONS, episodeId: EPISODE });
    expect(r).toMatchObject({
      ok: true,
      value: { kind: "episode", seasonNumber: 2, episodeNumber: 10 },
    });
    expect(d.targets).toEqual([{ episodeId: EPISODE }]);
  });

  it("esconde a nota e a data quando pedido", async () => {
    const r = await getStoryCard(deps(WATCH), USER, {
      ...OPTIONS,
      titleId: MOVIE,
      showRating: false,
      showDate: false,
    });
    expect(r).toMatchObject({
      ok: true,
      value: { halfStars: null, watchedLabel: null },
    });
  });

  it("recusa o que não foi assistido", async () => {
    const r = await getStoryCard(deps(null), USER, {
      ...OPTIONS,
      titleId: MOVIE,
    });
    expect(r).toMatchObject({ ok: false, error: { code: "NOT_WATCHED" } });
  });

  it.each([
    { ...OPTIONS },
    { ...OPTIONS, titleId: MOVIE, episodeId: EPISODE },
    { ...OPTIONS, titleId: "x" },
    { ...OPTIONS, titleId: MOVIE, model: "outro" },
  ])("recusa a entrada %o", async (input) => {
    const r = await getStoryCard(deps(WATCH), USER, input);
    expect(r).toMatchObject({ ok: false, error: { code: "INVALID_INPUT" } });
  });

  it("responde NOT_FOUND para item que não existe", async () => {
    const r = await getStoryCard(deps(WATCH), USER, {
      ...OPTIONS,
      titleId: EPISODE,
    });
    expect(r).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });
});

describe("storyDateLabel", () => {
  it.each([
    ["2026-12-10T15:00:00Z", "exact", "10 dez."],
    // 01:00 UTC ainda é o dia anterior no Brasil.
    ["2026-05-02T01:00:00Z", "exact", "1 mai."],
    ["2024-03-05T12:00:00Z", "day", "5 mar. 2024"],
    ["2025-12-01T12:00:00Z", "month", "em dez. 2025"],
    ["2024-01-01T12:00:00Z", "year", "em 2024"],
  ] as const)("%s (%s) vira %s", (date, precision, label) => {
    expect(storyDateLabel(new Date(date), precision, NOW)).toBe(label);
  });

  it("sem data não tem rótulo", () => {
    expect(storyDateLabel(null, "unknown", NOW)).toBeNull();
  });
});
