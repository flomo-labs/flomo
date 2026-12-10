import { describe, expect, it, vi } from "vitest";
import { listFriendShelf, listTitleFriends } from "./friend-shelves";

const user = { id: "00000000-0000-4000-8000-000000000001" } as never;

function deps() {
  return {
    shelves: {
      shelf: vi.fn().mockResolvedValue([]),
      titleFriends: vi.fn().mockResolvedValue({ total: 0, friends: [] }),
    },
  };
}

describe("prateleiras de amigos", () => {
  it("valida o tipo e aplica o limite padrão", async () => {
    const d = deps();
    expect((await listFriendShelf(d, user, { kind: "x" })).ok).toBe(false);
    expect((await listFriendShelf(d, user, { kind: "rated" })).ok).toBe(true);
    expect(d.shelves.shelf).toHaveBeenCalledWith({ kind: "rated", limit: 20 });
  });

  it("amigos do título pedem um uuid", async () => {
    const d = deps();
    expect((await listTitleFriends(d, user, { titleId: "1" })).ok).toBe(false);
    const id = "00000000-0000-4000-8000-000000000009";
    expect((await listTitleFriends(d, user, { titleId: id })).ok).toBe(true);
    expect(d.shelves.titleFriends).toHaveBeenCalledWith({
      titleId: id,
      limit: 20,
    });
  });
});
