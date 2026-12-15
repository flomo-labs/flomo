import { describe, expect, it } from "vitest";
import { clearHistory } from "./clear-history";
import { REAUTH_MAX_AGE_MS } from "./delete-account";
import type { ClearedHistory, HistoryRepository } from "./ports";

const NOW = new Date("2026-12-15T12:00:00Z");
const COUNTS: ClearedHistory = {
  titles: 3,
  watched: 10,
  ratings: 2,
  reactions: 4,
  characterVotes: 1,
  imports: 1,
};

function fake() {
  let calls = 0;
  const history: HistoryRepository = {
    async clearAll() {
      calls += 1;
      return COUNTS;
    },
  };
  return { history, calls: () => calls };
}

describe("clearHistory", () => {
  it("apaga e devolve as contagens para quem entrou há pouco", async () => {
    const { history, calls } = fake();
    const result = await clearHistory(
      { history, now: () => NOW },
      { signedInAt: new Date(NOW.getTime() - 60_000) },
    );
    expect(result).toEqual({ ok: true, value: COUNTS });
    expect(calls()).toBe(1);
  });

  it("aceita no limite da janela", async () => {
    const { history } = fake();
    const result = await clearHistory(
      { history, now: () => NOW },
      { signedInAt: new Date(NOW.getTime() - REAUTH_MAX_AGE_MS) },
    );
    expect(result.ok).toBe(true);
  });

  it.each([
    ["entrada antiga", new Date(NOW.getTime() - REAUTH_MAX_AGE_MS - 1)],
    ["hora desconhecida", null],
  ])("pede nova entrada (%s) e não apaga nada", async (_name, signedInAt) => {
    const { history, calls } = fake();
    const result = await clearHistory(
      { history, now: () => NOW },
      { signedInAt },
    );
    expect(result).toMatchObject({
      ok: false,
      error: { code: "REAUTH_REQUIRED" },
    });
    expect(calls()).toBe(0);
  });
});
