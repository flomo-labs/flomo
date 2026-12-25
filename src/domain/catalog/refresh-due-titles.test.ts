import { describe, expect, it, vi } from "vitest";
import { CatalogUnavailableError, type CatalogProvider } from "./ports";
import type { CatalogRef, ProviderTitle } from "./types";
import { refreshDueTitles } from "./refresh-due-titles";
import { fakeDeps, NOW, providerTitle } from "./test-fakes";

const DAY_MS = 24 * 60 * 60 * 1000;
const sleep = vi.fn(async () => {});

// Provedor que devolve o título pedido (o padrão do dublê devolve sempre o mesmo).
function setup() {
  const fetchTitle = vi.fn<CatalogProvider["fetchTitle"]>(
    async (r: CatalogRef): Promise<ProviderTitle | null> =>
      providerTitle({ ref: r }),
  );
  const { deps } = fakeDeps({ provider: { fetchTitle } });
  return { deps, fetchTitle };
}

function ref(id: string) {
  return { mediaType: "tv" as const, externalId: id };
}

async function seed(
  deps: ReturnType<typeof setup>["deps"],
  id: string,
  expiresInDays: number,
) {
  await deps.store.writeTitle(
    providerTitle({ ref: ref(id) }),
    new Date(NOW.getTime() + expiresInDays * DAY_MS),
  );
}

describe("refreshDueTitles", () => {
  it("atualiza só os vencidos, do mais atrasado ao menos, e adia o prazo", async () => {
    const { deps, fetchTitle } = setup();
    await seed(deps, "1", -1);
    await seed(deps, "2", -3);
    await seed(deps, "3", 5);

    const result = await refreshDueTitles(deps, { sleep });

    expect(result).toEqual({
      selected: 2,
      refreshed: 2,
      missing: 0,
      failed: 0,
      stoppedEarly: false,
      queueFull: false,
      stoppedByTime: false,
    });
    expect(fetchTitle.mock.calls.map((c) => c[0].externalId)).toEqual([
      "2",
      "1",
    ]);
  });

  it("é idempotente: a segunda execução não encontra nada vencido", async () => {
    const { deps, fetchTitle } = setup();
    await seed(deps, "1", -1);

    await refreshDueTitles(deps, { sleep });
    const second = await refreshDueTitles(deps, { sleep });

    expect(second.selected).toBe(0);
    expect(fetchTitle).toHaveBeenCalledTimes(1);
  });

  it("respeita o limite do lote e faz pausa entre as chamadas", async () => {
    const { deps, fetchTitle } = setup();
    for (const id of ["1", "2", "3"]) await seed(deps, id, -1);
    const pause = vi.fn(async () => {});

    const result = await refreshDueTitles(deps, {
      limit: 2,
      pauseMs: 50,
      sleep: pause,
    });

    expect(result.selected).toBe(2);
    expect(result.queueFull).toBe(true);
    expect(fetchTitle).toHaveBeenCalledTimes(2);
    expect(pause).toHaveBeenCalledTimes(1);
    expect(pause).toHaveBeenCalledWith(50);
  });

  it("título que o provedor não conhece mais: adia e segue", async () => {
    const { deps, fetchTitle } = setup();
    await seed(deps, "1", -2);
    await seed(deps, "2", -1);
    fetchTitle.mockImplementationOnce(async () => null);

    const result = await refreshDueTitles(deps, { sleep });

    expect(result).toMatchObject({ refreshed: 1, missing: 1, failed: 0 });
    const next = await refreshDueTitles(deps, { sleep });
    expect(next.selected).toBe(0);
  });

  it("provedor indisponível: para a execução e conta a falha", async () => {
    const { deps, fetchTitle } = setup();
    for (const id of ["1", "2", "3"]) await seed(deps, id, -1);
    fetchTitle.mockRejectedValue(new CatalogUnavailableError("fora"));

    const result = await refreshDueTitles(deps, { sleep });

    expect(result).toMatchObject({
      selected: 3,
      refreshed: 0,
      failed: 1,
      stoppedEarly: true,
    });
    expect(fetchTitle).toHaveBeenCalledTimes(1);
  });

  it("erro inesperado em um título não derruba os outros", async () => {
    const { deps, fetchTitle } = setup();
    await seed(deps, "1", -2);
    await seed(deps, "2", -1);
    fetchTitle.mockRejectedValueOnce(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await refreshDueTitles(deps, { sleep });

    expect(result).toMatchObject({ refreshed: 1, failed: 1 });
    expect(result.stoppedEarly).toBe(false);
  });

  it("tempo esgotado: não começa outro título", async () => {
    const { deps, fetchTitle } = setup();
    for (const id of ["1", "2", "3"]) await seed(deps, id, -1);
    let now = 0;
    fetchTitle.mockImplementation(async (r) => {
      now += 30;
      return providerTitle({ ref: r });
    });

    const result = await refreshDueTitles(deps, {
      sleep,
      budgetMs: 50,
      clock: () => now,
    });

    expect(result).toMatchObject({
      selected: 3,
      refreshed: 2,
      stoppedByTime: true,
    });
    expect(fetchTitle).toHaveBeenCalledTimes(2);
  });

  it("limite zero não consulta o provedor", async () => {
    const { deps, fetchTitle } = setup();
    await seed(deps, "1", -1);
    const result = await refreshDueTitles(deps, { limit: 0, sleep });
    expect(result.selected).toBe(0);
    expect(fetchTitle).not.toHaveBeenCalled();
  });
});
