import { describe, expect, it } from "vitest";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import {
  selectStories,
  storyPosters,
  storyTone,
  tunnelYears,
} from "./select-stories";

const title = (name: string) => ({
  titleId: name,
  name,
  posterPath: `/${name}.jpg`,
});
const recap = (blocks: object) =>
  ({ year: 2026, ...blocks }) as unknown as YearRecap;
const ids = (blocks: object) =>
  selectStories(recap(blocks), 0).map((story) => story.id);

describe("selectStories", () => {
  it("bloco sem dado não vira story", () => {
    expect(ids({})).toEqual(["opening"]);
    expect(ids({ watchTime: { minutes: 90 }, favorites: null })).toEqual([
      "opening",
      "hours",
    ]);
  });

  it("quem só viu filmes ganha o story dos filmes", () => {
    expect(ids({ topSeries: null, topMovies: [title("a")] })).toContain(
      "series",
    );
  });

  it("emoção sem título não vira story", () => {
    const reaction = { reaction: "chocado", title: null };
    expect(ids({ reaction })).not.toContain("emotion");
    expect(ids({ reaction: { ...reaction, title: title("a") } })).toContain(
      "emotion",
    );
  });

  it("meses e gêneros são frações do maior", () => {
    const list = Array.from({ length: 12 }, (_, i) => ({ minutes: i * 10 }));
    const [, months, genres] = selectStories(
      recap({
        months: { best: 12, list },
        genres: { all: [{ titles: 8 }, { titles: 4 }, { titles: 2 }] },
      }),
      0,
    );
    expect(months.data).toMatchObject({ best: 11 });
    expect((months.data as { share: number[] }).share.at(-1)).toBe(1);
    expect(genres.data).toEqual({ share: [1, 0.5, 0.25] });
  });
});

describe("tunnelYears", () => {
  it("vai do ano à década, com no máximo 17 anos", () => {
    expect(tunnelYears(2026, 2020)).toEqual([
      2026, 2025, 2024, 2023, 2022, 2021, 2020,
    ]);
    const long = tunnelYears(2026, 1950);
    expect(long).toHaveLength(17);
    expect([long[0], long.at(-1)]).toEqual([2026, 1950]);
  });

  it("título do próprio ano ainda tem para onde viajar", () => {
    expect(tunnelYears(2020, 2020).length).toBeGreaterThan(1);
  });
});

describe("storyPosters", () => {
  it("lista do ano primeiro, sem repetir nos que completam", () => {
    const [a, b, c] = ["a", "b", "c"].map(title);
    expect(
      storyPosters(recap({ topSeries: [a, b], favorites: [b, c] })),
    ).toEqual(["/a.jpg", "/b.jpg", "/c.jpg"]);
  });

  it("sem nenhum pôster, as cenas ainda têm folhas", () => {
    expect(storyPosters(recap({}))).toEqual([null, null, null]);
  });
});

describe("storyTone", () => {
  it("a emoção manda no tom do story dela", () => {
    const emotion = (reaction: "triste" | "empolgado") =>
      storyTone({ id: "emotion", data: { reaction, poster: null } });
    expect([emotion("triste"), emotion("empolgado")]).toEqual([
      "navy",
      "amber",
    ]);
  });
});
