import { describe, expect, it, vi } from "vitest";
import { listFriendActivity } from "./friend-activity";
import type { FriendActivityRepository } from "./ports";

const user = { id: "00000000-0000-4000-8000-000000000001" };

function deps() {
  const list = vi.fn<FriendActivityRepository["list"]>().mockResolvedValue([]);
  return { list, deps: { activity: { list } } };
}

describe("listFriendActivity", () => {
  it("usa a primeira página de 30 por padrão", async () => {
    const d = deps();
    const r = await listFriendActivity(d.deps, user as never, undefined);
    expect(r.ok).toBe(true);
    expect(d.list).toHaveBeenCalledWith({ limit: 30, after: null });
  });

  it("repassa o cursor e o limite", async () => {
    const d = deps();
    await listFriendActivity(d.deps, user as never, {
      limit: 10,
      after: { cursorAt: "2026-12-09 10:00:00.123456+00", eventKey: "c:1" },
    });
    expect(d.list).toHaveBeenCalledWith({
      limit: 10,
      after: { cursorAt: "2026-12-09 10:00:00.123456+00", eventKey: "c:1" },
    });
  });

  it("recusa limite fora da faixa e cursor incompleto", async () => {
    const d = deps();
    for (const input of [
      { limit: 0 },
      { limit: 51 },
      { after: { cursorAt: "x" } },
    ]) {
      const r = await listFriendActivity(d.deps, user as never, input);
      expect(r.ok).toBe(false);
    }
    expect(d.list).not.toHaveBeenCalled();
  });
});
