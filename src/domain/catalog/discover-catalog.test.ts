import { describe, expect, it } from "vitest";
import { discoverCatalog } from "./discover-catalog";
import {
  DISCOVER_DEEP_TTL_MS,
  DISCOVER_EMPTY_TTL_MS,
  DISCOVER_TTL_MS,
} from "./freshness";
import { CatalogUnavailableError } from "./ports";
import { searchCatalog } from "./search-catalog";
import { fakeDeps, NOW, searchPage } from "./test-fakes";

const PAST = new Date(NOW.getTime() - 1000);
const FUTURE = new Date(NOW.getTime() + 1000);
const KEY = "discover:pt-BR:BR:all:-:-:-:-:-:votes:1";

describe("discoverCatalog", () => {
  it("valida a entrada", async () => {
    const { deps, provider } = fakeDeps();
    for (const input of [
      { genres: ["acao", "drama", "crime"] },
      { genres: ["inexistente"] },
      { providerId: "999" },
      { minRating: "6" },
      { minRating: "4", maxRating: "3" },
      { sort: "aleatoria" },
      { page: 21 },
      { year: 1800 },
      { yearBand: "2020s", year: 2021 },
    ]) {
      expect(await discoverCatalog(deps, input)).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT" },
      });
    }
    expect(provider.discover).not.toHaveBeenCalled();
  });

  it("sem cache, consulta o provedor com os padrões e grava por 6 horas", async () => {
    const { deps, provider, memory } = fakeDeps();
    const result = await discoverCatalog(deps, {});
    expect(result).toEqual({ ok: true, value: searchPage() });
    expect(provider.discover).toHaveBeenCalledWith(
      { page: 1, genres: [], sort: "votes" },
      "BR",
      "pt-BR",
    );
    expect(memory.searches.get(KEY)?.expiresAt).toEqual(
      new Date(NOW.getTime() + DISCOVER_TTL_MS),
    );
  });

  it("gêneros em outra ordem ou repetidos são a mesma chave de cache", async () => {
    const { deps, provider } = fakeDeps();
    await discoverCatalog(deps, { genres: ["drama", "acao"] });
    await discoverCatalog(deps, { genres: ["acao", "drama", "acao"] });
    expect(provider.discover).toHaveBeenCalledTimes(1);
    expect(provider.discover).toHaveBeenCalledWith(
      expect.objectContaining({ genres: ["acao", "drama"] }),
      "BR",
      "pt-BR",
    );
  });

  it("filtros diferentes não dividem o cache", async () => {
    const { deps, provider } = fakeDeps();
    await discoverCatalog(deps, { providerId: "8" });
    await discoverCatalog(deps, { providerId: "337" });
    await discoverCatalog(deps, { sort: "rating" });
    await discoverCatalog(deps, { year: 2020 });
    await discoverCatalog(deps, { mediaType: "tv" });
    await discoverCatalog(deps, { mediaType: "novelas" });
    await discoverCatalog(deps, { mediaType: "animes" });
    expect(provider.discover).toHaveBeenCalledTimes(7);
  });

  it("os dois limites da nota entram na chave de cache", async () => {
    const { deps, provider } = fakeDeps();
    await discoverCatalog(deps, { minRating: "2" });
    await discoverCatalog(deps, { maxRating: "2" });
    await discoverCatalog(deps, { minRating: "2", maxRating: "4" });
    await discoverCatalog(deps, { minRating: "2", maxRating: "4.5" });
    expect(provider.discover).toHaveBeenCalledTimes(4);
  });

  it("faixa de nota inteira é o mesmo que sem filtro", async () => {
    const { deps, provider, memory } = fakeDeps();
    await discoverCatalog(deps, { minRating: "0", maxRating: "5" });
    await discoverCatalog(deps, {});
    expect(provider.discover).toHaveBeenCalledTimes(1);
    expect(memory.searches.has(KEY)).toBe(true);
  });

  it("aceita novelas e animes e recusa tipo fora da lista", async () => {
    const { deps, provider } = fakeDeps();
    expect((await discoverCatalog(deps, { mediaType: "novelas" })).ok).toBe(
      true,
    );
    expect(provider.discover).toHaveBeenCalledWith(
      expect.objectContaining({ mediaType: "novelas" }),
      "BR",
      "pt-BR",
    );
    const bad = await discoverCatalog(deps, { mediaType: "soap" });
    expect(bad.ok).toBe(false);
  });

  it("prazo por página: até a 5ª, 6 horas; mais fundo, 15 minutos; vazio, 10 minutos", async () => {
    const { deps, provider, memory } = fakeDeps();
    await discoverCatalog(deps, { page: 5 });
    await discoverCatalog(deps, { page: 6 });
    vi_empty(provider);
    await discoverCatalog(deps, { genres: ["drama"] });
    const ttl = (key: string) =>
      memory.searches.get(key)!.expiresAt.getTime() - NOW.getTime();
    expect(ttl("discover:pt-BR:BR:all:-:-:-:-:-:votes:5")).toBe(
      DISCOVER_TTL_MS,
    );
    expect(ttl("discover:pt-BR:BR:all:-:-:-:-:-:votes:6")).toBe(
      DISCOVER_DEEP_TTL_MS,
    );
    expect(ttl("discover:pt-BR:BR:all:drama:-:-:-:-:votes:1")).toBe(
      DISCOVER_EMPTY_TTL_MS,
    );
  });

  it("cache válido responde sem consultar o provedor", async () => {
    const { deps, provider, memory, tasks } = fakeDeps();
    memory.searches.set(KEY, {
      value: searchPage("Do cache"),
      expiresAt: FUTURE,
    });
    const result = await discoverCatalog(deps, {});
    expect(result).toEqual({ ok: true, value: searchPage("Do cache") });
    expect(provider.discover).not.toHaveBeenCalled();
    expect(tasks).toHaveLength(0);
  });

  it("cache vencido responde com ele e atualiza em segundo plano", async () => {
    const { deps, provider, memory, runBackground } = fakeDeps();
    memory.searches.set(KEY, { value: searchPage("Antigo"), expiresAt: PAST });
    const result = await discoverCatalog(deps, {});
    expect(result).toEqual({ ok: true, value: searchPage("Antigo") });
    await runBackground();
    expect(provider.discover).toHaveBeenCalledTimes(1);
    expect(memory.searches.get(KEY)?.value).toEqual(searchPage());
  });

  it("apaga em segundo plano as páginas vencidas há mais de 7 dias", async () => {
    const { deps, memory, runBackground } = fakeDeps();
    const old = "discover:pt-BR:BR:all:-:-:-:-:-:rating:3";
    memory.searches.set(old, {
      value: searchPage(),
      expiresAt: new Date(NOW.getTime() - 8 * 24 * 60 * 60 * 1000),
    });
    memory.searches.set("search:pt-BR:1:got", {
      value: searchPage(),
      expiresAt: new Date(0),
    });
    await discoverCatalog(deps, {});
    await runBackground();
    expect(memory.searches.has(old)).toBe(false);
    expect(memory.searches.has("search:pt-BR:1:got")).toBe(true);
  });

  it("provedor indisponível: erro amigável e nada gravado", async () => {
    const { deps, memory } = fakeDeps({
      provider: {
        discover: async () => {
          throw new CatalogUnavailableError("fora do ar");
        },
      },
    });
    expect(await discoverCatalog(deps, {})).toMatchObject({
      ok: false,
      error: { code: "CATALOG_UNAVAILABLE" },
    });
    expect(memory.searches.size).toBe(0);
  });
});

describe("busca por texto com filtros do Descobrir", () => {
  it("recusa a combinação com erro claro, sem consultar o provedor", async () => {
    const { deps, provider } = fakeDeps();
    for (const filter of [
      { genres: ["acao"] },
      { providerId: "8" },
      { year: 2020 },
      { yearBand: "2020s" },
      { minRating: "3" },
      { maxRating: "4" },
      { sort: "rating" },
    ]) {
      const result = await searchCatalog(deps, { query: "dark", ...filter });
      expect(result).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT" },
      });
    }
    expect(provider.search).not.toHaveBeenCalled();
  });

  it("valores vazios não contam como filtro", async () => {
    const { deps, provider } = fakeDeps();
    const result = await searchCatalog(deps, {
      query: "dark",
      genres: [],
      sort: "",
      providerId: " ",
    });
    expect(result.ok).toBe(true);
    expect(provider.search).toHaveBeenCalledTimes(1);
  });

  it("o tipo continua valendo na busca por texto", async () => {
    const { deps, provider } = fakeDeps();
    await searchCatalog(deps, { query: "dark", mediaType: "tv" });
    expect(provider.search).toHaveBeenCalledTimes(1);
  });
});

function vi_empty(provider: { discover: unknown }) {
  (
    provider.discover as { mockResolvedValue: (v: unknown) => void }
  ).mockResolvedValue({ page: 1, totalPages: 0, totalResults: 0, items: [] });
}
