import { describe, expect, it } from "vitest";
import {
  canAsk,
  NEVER_ASKED,
  parseMemory,
  snooze,
  SNOOZE_MS,
} from "./prompt";

describe("cartão de feedback", () => {
  it("volta uma única vez, 7 dias depois de \"Agora não\"", () => {
    const once = snooze(NEVER_ASKED, 0);
    expect(canAsk(once, SNOOZE_MS - 1)).toBe(false);
    expect(canAsk(once, SNOOZE_MS)).toBe(true);
    expect(canAsk(snooze(once, SNOOZE_MS), SNOOZE_MS * 10)).toBe(false);
  });

  it("\"Não perguntar mais\" encerra", () => {
    expect(canAsk({ ...NEVER_ASKED, closed: true }, 0)).toBe(false);
  });

  it("registro ilegível conta como nunca perguntado", () => {
    expect(parseMemory("{")).toEqual(NEVER_ASKED);
    expect(canAsk(parseMemory(null), 0)).toBe(true);
  });
});
