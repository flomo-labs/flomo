import { describe, expect, it, vi } from "vitest";
import { getCast } from "./cast";
import { CatalogUnavailableError } from "./ports";
import { castMembers, fakeDeps, NOW } from "./test-fakes";
import { getTitleByRef } from "./titles";

const DAY_MS = 24 * 60 * 60 * 1000;
const REF = { mediaType: "tv", externalId: "1399" };

async function savedTitle(deps: Parameters<typeof getTitleByRef>[0]) {
  const result = await getTitleByRef(deps, REF);
  if (!result.ok) throw new Error("título não gravado");
  return result.value.id;
}

describe("getCast", () => {
  it("valida o uuid e exige temporada e episódio juntos", async () => {
    const { deps, provider } = fakeDeps();
    expect(await getCast(deps, { titleId: "x" })).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
    const titleId = await savedTitle(deps);
    expect(await getCast(deps, { titleId, seasonNumber: 1 })).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT" },
    });
    expect(provider.fetchCast).not.toHaveBeenCalled();
  });

  it("título desconhecido: TITLE_NOT_FOUND", async () => {
    const { deps } = fakeDeps();
    expect(
      await getCast(deps, { titleId: "00000000-0000-4000-8000-0000000000ff" }),
    ).toMatchObject({ ok: false, error: { code: "TITLE_NOT_FOUND" } });
  });

  it("busca no provedor e guarda por 7 dias", async () => {
    const { deps, provider, memory } = fakeDeps();
    const titleId = await savedTitle(deps);
    const result = await getCast(deps, { titleId });
    expect(result).toEqual({ ok: true, value: castMembers() });
    expect(provider.fetchCast).toHaveBeenCalledWith(REF, undefined);
    expect(memory.cast.get("cast2:tv/1399")?.expiresAt).toEqual(
      new Date(NOW.getTime() + 7 * DAY_MS),
    );
  });

  it("episódio: pede os convidados e guarda numa chave própria", async () => {
    const { deps, provider, memory } = fakeDeps();
    const titleId = await savedTitle(deps);
    await getCast(deps, { titleId, seasonNumber: 2, episodeNumber: 5 });
    expect(provider.fetchCast).toHaveBeenCalledWith(REF, {
      seasonNumber: 2,
      episodeNumber: 5,
    });
    expect(memory.cast.has("cast2:tv/1399/s2e5")).toBe(true);
  });

  it("cache válido: não chama o provedor", async () => {
    const { deps, provider } = fakeDeps();
    const titleId = await savedTitle(deps);
    await getCast(deps, { titleId });
    await getCast(deps, { titleId });
    expect(provider.fetchCast).toHaveBeenCalledTimes(1);
  });

  it("cache vencido: devolve o gravado e atualiza depois", async () => {
    const { deps, provider, memory, runBackground } = fakeDeps();
    const titleId = await savedTitle(deps);
    memory.cast.set("cast2:tv/1399", {
      value: [],
      expiresAt: new Date(NOW.getTime() - 1),
    });
    expect(await getCast(deps, { titleId })).toEqual({ ok: true, value: [] });
    expect(provider.fetchCast).not.toHaveBeenCalled();
    await runBackground();
    expect(memory.cast.get("cast2:tv/1399")?.value).toHaveLength(2);
  });

  it("provedor sem o título: TITLE_NOT_FOUND", async () => {
    const { deps } = fakeDeps({
      provider: { fetchCast: vi.fn(async () => null) },
    });
    const titleId = await savedTitle(deps);
    expect(await getCast(deps, { titleId })).toMatchObject({
      ok: false,
      error: { code: "TITLE_NOT_FOUND" },
    });
  });

  it("provedor fora do ar: CATALOG_UNAVAILABLE", async () => {
    const { deps } = fakeDeps({
      provider: {
        fetchCast: vi.fn(async () => {
          throw new CatalogUnavailableError("fora");
        }),
      },
    });
    const titleId = await savedTitle(deps);
    expect(await getCast(deps, { titleId })).toMatchObject({
      ok: false,
      error: { code: "CATALOG_UNAVAILABLE" },
    });
  });
});
