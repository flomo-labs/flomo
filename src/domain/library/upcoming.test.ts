import { describe, expect, it } from "vitest";
import { markEpisodeWatched } from "./mark-watched";
import { listUpcoming, listUpcomingRange, upcomingGroup } from "./upcoming";
import { createFakeLibrary, type FakeEpisode, USER } from "./test-fakes";

// "Hoje" nos testes de domínio é 2026-10-16 (NOW).
const SERIES = "aaaaaaaa-0000-4000-8000-000000000001";
const MOVIE = "aaaaaaaa-0000-4000-8000-000000000002";
const MOVIE2 = "aaaaaaaa-0000-4000-8000-000000000003";
const OTHER = "aaaaaaaa-0000-4000-8000-000000000004";

function episode(
  n: number,
  airDate: string | null,
  titleId = SERIES,
  seasonNumber = 1,
): FakeEpisode {
  return {
    id: `bbbbbbbb-0000-4000-8000-${titleId.slice(-2)}${seasonNumber}0000${String(n).padStart(5, "0")}`,
    titleId,
    seasonNumber,
    episodeNumber: n,
    airDate,
  };
}

const E1 = episode(1, "2026-01-01");
const E2 = episode(2, "2026-10-16");
const E3 = episode(3, "2026-10-23");
const E4 = episode(4, "2026-10-30");
const SPECIAL = episode(1, "2026-10-17", SERIES, 0);

function setup() {
  const lib = createFakeLibrary({
    titles: {
      [SERIES]: "tv",
      [MOVIE]: "movie",
      [MOVIE2]: "movie",
      [OTHER]: "tv",
    },
    episodes: [E1, E2, E3, E4, SPECIAL],
    releaseDates: { [MOVIE]: "2026-11-01", [MOVIE2]: "2026-10-01" },
  });
  return lib;
}

async function dates(lib: ReturnType<typeof setup>, input: unknown = {}) {
  const r = await listUpcoming(lib.deps, USER, input);
  if (!r.ok) throw new Error("falhou");
  return r.value;
}

describe("lançamentos futuros", () => {
  it("série traz um só episódio: o próximo de hoje em diante depois do visto", async () => {
    const lib = setup();
    await markEpisodeWatched(lib.deps, USER, { episodeId: E1.id });
    const { items } = await dates(lib);
    expect(items.map((i) => i.next?.episodeId)).toEqual([E2.id]);
    expect(items[0].date).toBe("2026-10-16");
  });

  it("episódio já visto ou anterior ao mais avançado visto não entra", async () => {
    const lib = setup();
    await markEpisodeWatched(lib.deps, USER, { episodeId: E2.id });
    const { items } = await dates(lib);
    expect(items.map((i) => i.next?.episodeId)).toEqual([E3.id]);
  });

  it("especial não conta e série sem episódio futuro não aparece", async () => {
    const lib = setup();
    await markEpisodeWatched(lib.deps, USER, { episodeId: E4.id });
    expect((await dates(lib)).items).toEqual([]);
  });

  it("filme em Quero ver lançado de hoje em diante entra; já lançado, não", async () => {
    const lib = setup();
    lib.setStatus(MOVIE, "watchlist");
    lib.setStatus(MOVIE2, "watchlist");
    const { items } = await dates(lib);
    expect(items.map((i) => i.titleId)).toEqual([MOVIE]);
    expect(items[0].next).toBeNull();
  });

  it("Pausado, Abandonado, Assistido e oculto ficam de fora", async () => {
    const lib = setup();
    await markEpisodeWatched(lib.deps, USER, { episodeId: E1.id });
    lib.setStatus(SERIES, "paused");
    expect((await dates(lib)).items).toEqual([]);
    lib.setStatus(SERIES, "watching");
    await lib.deps.library.setTitleHidden(USER.id, SERIES, true);
    expect((await dates(lib)).items).toEqual([]);
  });

  it("ordena da data mais próxima para a mais distante e pagina por cursor", async () => {
    const lib = setup();
    await markEpisodeWatched(lib.deps, USER, { episodeId: E1.id });
    lib.setStatus(MOVIE, "watchlist");
    const first = await dates(lib, { limit: 1 });
    expect(first.items.map((i) => i.titleId)).toEqual([SERIES]);
    expect(first.nextCursor).toEqual({ date: "2026-10-16", titleId: SERIES });
    const second = await dates(lib, { limit: 1, after: first.nextCursor });
    expect(second.items.map((i) => i.titleId)).toEqual([MOVIE]);
    expect(second.nextCursor).toBeNull();
  });

  it("pedido inválido é recusado", async () => {
    const lib = setup();
    const r = await listUpcoming(lib.deps, USER, { limit: 0 });
    expect(r.ok).toBe(false);
  });
});

describe("lançamentos por intervalo de datas", () => {
  // Outubro inteiro: o começo do mês já passou em relação a "hoje" (16/10).
  const OCTOBER = { from: "2026-10-01", to: "2026-10-31" };

  async function range(lib: ReturnType<typeof setup>, input: unknown) {
    const r = await listUpcomingRange(lib.deps, USER, input);
    if (!r.ok) throw new Error("falhou");
    return r.value;
  }

  it("traz todos os episódios ainda não vistos, de hoje em diante", async () => {
    const lib = setup();
    await markEpisodeWatched(lib.deps, USER, { episodeId: E1.id });
    await markEpisodeWatched(lib.deps, USER, { episodeId: E3.id });
    const items = await range(lib, OCTOBER);
    // E2 sai hoje e segue na lista mesmo com o E3 (posterior) já visto.
    expect(items.map((i) => i.next?.episodeId)).toEqual([E2.id, E4.id]);
    expect(items.map((i) => i.date)).toEqual(["2026-10-16", "2026-10-30"]);
  });

  it("respeita o fim do intervalo e o filme em Quero ver", async () => {
    const lib = setup();
    await markEpisodeWatched(lib.deps, USER, { episodeId: E1.id });
    lib.setStatus(MOVIE, "watchlist");
    lib.setStatus(MOVIE2, "watchlist");
    const items = await range(lib, { from: "2026-10-24", to: "2026-11-01" });
    expect(items.map((i) => [i.titleId, i.date])).toEqual([
      [SERIES, "2026-10-30"],
      [MOVIE, "2026-11-01"],
    ]);
  });

  it("intervalo inteiro no passado volta vazio", async () => {
    const lib = setup();
    lib.setStatus(SERIES, "watching");
    expect(await range(lib, { from: "2026-09-15", to: "2026-10-15" })).toEqual(
      [],
    );
  });

  it("Pausado e oculto ficam de fora", async () => {
    const lib = setup();
    await markEpisodeWatched(lib.deps, USER, { episodeId: E1.id });
    lib.setStatus(SERIES, "paused");
    expect(await range(lib, OCTOBER)).toEqual([]);
    lib.setStatus(SERIES, "watching");
    await lib.deps.library.setTitleHidden(USER.id, SERIES, true);
    expect(await range(lib, OCTOBER)).toEqual([]);
  });

  it.each([
    { from: "2026-11-02", to: "2026-11-01" },
    { from: "2026-11-01", to: "2026-12-02" },
    { from: "2026-02-30", to: "2026-03-05" },
    {},
  ])("recusa o intervalo %o", async (input) => {
    const r = await listUpcomingRange(setup().deps, USER, input);
    expect(r.ok).toBe(false);
  });
});

describe("grupo da data", () => {
  // 2026-12-27 é domingo, 2026-12-25 é sexta e 2026-12-26 é sábado.
  it.each([
    ["2026-12-27", "2026-12-27", "today"],
    ["2026-12-28", "2026-12-27", "tomorrow"],
    ["2026-12-29", "2026-12-27", "week"],
    ["2027-01-02", "2026-12-27", "week"],
    ["2027-01-03", "2026-12-27", "later"],
    ["2026-12-29", "2026-12-25", "later"],
    ["2026-12-27", "2026-12-26", "tomorrow"],
    ["2026-12-28", "2026-12-26", "later"],
  ])("%s visto em %s é %s", (date, today, group) => {
    expect(upcomingGroup(date, today)).toBe(group);
  });
});
