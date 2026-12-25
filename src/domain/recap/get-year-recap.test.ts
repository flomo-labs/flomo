import { describe, expect, it, vi } from "vitest";
import { getYearRecap } from "./get-year-recap";
import type { RecapData, RecapEvent, RecapTitle } from "./ports";

// Meio-dia de 25/12/2026 em São Paulo.
const now = new Date("2026-12-25T15:00:00Z");

function title(titleId: string, over: Partial<RecapTitle> = {}): RecapTitle {
  return {
    titleId,
    isMovie: false,
    name: titleId,
    posterPath: null,
    releaseDate: null,
    originalLanguage: null,
    publicScore: null,
    publicVotes: 0,
    finished: false,
    genres: [],
    ...over,
  };
}

function event(
  titleId: string,
  day: string,
  over: Partial<RecapEvent> = {},
): RecapEvent {
  return {
    titleId,
    episodeId: `${titleId}-${day}`,
    day,
    watchedAt: `${day}T15:00:00Z`,
    precision: "exact",
    live: true,
    minutes: 40,
    rating: null,
    ...over,
  };
}

function recap(data: Partial<RecapData>) {
  const load = vi.fn().mockResolvedValue({
    events: [],
    titles: [],
    reactions: [],
    votes: [],
    social: { comments: 0, likesReceived: 0 },
    ...data,
  } satisfies RecapData);
  return getYearRecap({ load }, { now });
}

describe("getYearRecap", () => {
  it("sem histórico, todo bloco vem nulo", async () => {
    const { year, ...blocks } = await recap({});
    expect(year).toBe(2026);
    expect(Object.values(blocks).every((b) => b === null)).toBe(true);
  });

  it("conta item uma vez e cada visualização nas horas e nos meses", async () => {
    const r = await recap({
      titles: [title("s")],
      events: [
        event("s", "2026-03-01", { episodeId: "e1" }),
        event("s", "2026-04-01", { episodeId: "e1", live: false }),
      ],
    });
    expect(r.watchTime).toEqual({ minutes: 80, episodes: 1, movies: 0 });
    expect(r.months?.list[2].views).toBe(1);
    expect(r.months?.list[3].views).toBe(1);
    expect(r.rewatched).toMatchObject({ episodeId: "e1", times: 2 });
  });

  it("campeão do mês é o título com mais tempo", async () => {
    const r = await recap({
      titles: [title("s"), title("f", { isMovie: true })],
      events: [
        event("s", "2026-03-01"),
        event("s", "2026-03-02"),
        event("f", "2026-03-03", { episodeId: null, minutes: 120 }),
        event("s", "2026-04-01"),
      ],
    });
    expect(r.months?.list[2].title?.titleId).toBe("f");
    expect(r.months?.list[3].title?.titleId).toBe("s");
    expect(r.months?.list[0].title).toBeNull();
  });

  it("maratona e sequência ignoram o que não foi marcado um a um na hora", async () => {
    const days = ["2026-05-01", "2026-05-02", "2026-05-03"];
    const r = await recap({
      titles: [title("s")],
      events: [
        ...days.map((d) => event("s", d)),
        ...[1, 2, 3, 4].map((n) =>
          event("s", "2026-06-10", { episodeId: `i${n}`, live: false }),
        ),
        // Temporada marcada de uma vez: mesmo instante.
        ...[1, 2, 3].map((n) =>
          event("s", "2026-07-01", { episodeId: `b${n}` }),
        ),
      ],
    });
    expect(r.marathon).toBeNull();
    expect(r.streak).toEqual({
      days: 3,
      from: "2026-05-01",
      to: "2026-05-03",
    });
    expect(r.weekday).toBeNull();
    expect(r.bookends?.last.day).toBe("2026-07-01");
  });

  it("rankings, notas, reação, personagem e época", async () => {
    const titles = [
      title("serie", {
        finished: true,
        releaseDate: "2015-01-01",
        originalLanguage: "ko",
        genres: [{ id: "d", name: "Drama" }],
      }),
      title("filme", {
        isMovie: true,
        releaseDate: "1954-01-01",
        originalLanguage: "en",
        publicScore: 4,
        publicVotes: 100,
      }),
    ];
    const reaction = { titleId: "serie", reaction: "chocado" as const };
    const vote = {
      titleId: "serie",
      personId: "1",
      personName: "Pessoa",
      character: "Nina",
    };
    const r = await recap({
      titles,
      events: [
        event("serie", "2026-02-01"),
        event("filme", "2026-02-02", { episodeId: null, rating: 9 }),
      ],
      reactions: [reaction, reaction],
      votes: [vote, vote],
      social: { comments: 2, likesReceived: 0 },
    });
    expect(r.topSeries?.[0].titleId).toBe("serie");
    expect(r.topMovies?.[0].titleId).toBe("filme");
    expect(r.favorites).toMatchObject([{ titleId: "filme", halfStars: 9 }]);
    expect(r.versusPublic).toMatchObject({ mine: 9, public: 4 });
    expect(r.reaction).toMatchObject({ reaction: "chocado", total: 2 });
    expect(r.character).toMatchObject({ character: "Nina", votes: 2 });
    expect(r.finishedSeries).toHaveLength(1);
    expect(r.era?.oldest.year).toBe(1954);
    expect(r.languages).toHaveLength(2);
    expect(r.genres?.series).toEqual([{ id: "d", name: "Drama", titles: 1 }]);
    expect(r.genres?.all).toEqual([{ id: "d", name: "Drama", titles: 1 }]);
    expect(r.social).toEqual({ comments: 2, likesReceived: 0 });
  });

  it("reação do ano prefere a emoção à opinião", async () => {
    const react = (reaction: RecapData["reactions"][number]["reaction"]) => ({
      titleId: "s",
      reaction,
    });
    const base = { titles: [title("s")], events: [event("s", "2026-02-01")] };
    const mixed = await recap({
      ...base,
      reactions: [react("amei"), react("amei"), react("tenso")],
    });
    expect(mixed.reaction).toMatchObject({
      reaction: "tenso",
      feeling: true,
      total: 1,
      others: [],
    });
    const only = await recap({ ...base, reactions: [react("gostei")] });
    expect(only.reaction).toMatchObject({ reaction: "gostei", feeling: false });
  });

  it("dá um perfil só com registros suficientes", async () => {
    const movie = title("f", { isMovie: true });
    const views = (n: number) =>
      Array.from({ length: n }, (_, i) =>
        event("f", `2026-01-${String(i + 1).padStart(2, "0")}`, {
          episodeId: null,
          live: false,
        }),
      );
    expect(
      (await recap({ titles: [movie], events: views(9) })).profile,
    ).toBeNull();
    expect(
      (await recap({ titles: [movie], events: views(10) })).profile,
    ).toEqual({ id: "bis", value: 0.9 });
  });

  it("troca ano inválido ou futuro pelo atual", async () => {
    const load = vi.fn().mockResolvedValue({
      events: [],
      titles: [],
      reactions: [],
      votes: [],
      social: { comments: 0, likesReceived: 0 },
    });
    expect((await getYearRecap({ load }, { year: 2024, now })).year).toBe(2024);
    for (const year of [2027, 1800, 2025.5, Number.NaN]) {
      expect((await getYearRecap({ load }, { year, now })).year).toBe(2026);
    }
    expect(load).toHaveBeenNthCalledWith(1, 2024);
  });
});
