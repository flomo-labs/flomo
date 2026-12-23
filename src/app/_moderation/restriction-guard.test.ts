import { beforeEach, describe, expect, it, vi } from "vitest";

const { loadMyRestriction } = vi.hoisted(() => ({
  loadMyRestriction: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("./queries", () => ({ loadMyRestriction }));

import {
  guardRestriction,
  isRestrictionError,
  restrictionMessage,
} from "./restriction-guard";

const user = { id: "u1" } as never;

beforeEach(() => loadMyRestriction.mockReset());

describe("isRestrictionError", () => {
  it("acha o SN001 no erro ou em qualquer causa", () => {
    expect(isRestrictionError({ code: "SN001" })).toBe(true);
    expect(isRestrictionError({ cause: { cause: { code: "SN001" } } })).toBe(
      true,
    );
    expect(isRestrictionError({ cause: { code: "23505" } })).toBe(false);
    expect(isRestrictionError(null)).toBe(false);
  });
});

describe("restrictionMessage", () => {
  it("informa a data da suspensão", () => {
    const text = restrictionMessage({
      kind: "suspended",
      endsAt: new Date("2026-12-20T15:00:00Z"),
    });
    expect(text).toMatch(/^Sua conta está suspensa até 20\/12\/2026/);
  });
  it("trata o banimento e a suspensão sem data", () => {
    expect(restrictionMessage({ kind: "banned", endsAt: null })).toBe(
      "Sua conta foi banida.",
    );
    expect(restrictionMessage(null)).toBe("Sua conta está suspensa.");
  });
});

describe("guardRestriction", () => {
  it("devolve o resultado quando a escrita passa", async () => {
    await expect(guardRestriction(user, async () => 1)).resolves.toBe(1);
  });
  it("troca o SN001 por ACCOUNT_RESTRICTED com a data", async () => {
    loadMyRestriction.mockResolvedValue({
      kind: "suspended",
      endsAt: new Date("2026-12-20T15:00:00Z"),
    });
    const result = await guardRestriction(user, async () => {
      throw { cause: { code: "SN001" } };
    });
    expect(result).toMatchObject({
      ok: false,
      error: { code: "ACCOUNT_RESTRICTED" },
    });
  });
  it("leva aos avisos quando a moderação já tirou o conteúdo", async () => {
    const result = await guardRestriction(user, async () => {
      throw { cause: { code: "MD001" } };
    });
    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "ACCOUNT_RESTRICTED",
        message: "A moderação removeu este conteúdo. Escolha outro.",
      },
    });
  });
  it("repassa outros erros", async () => {
    await expect(
      guardRestriction(user, async () => {
        throw new Error("falha");
      }),
    ).rejects.toThrow("falha");
  });
});
