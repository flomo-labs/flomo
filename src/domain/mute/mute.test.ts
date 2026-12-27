import { describe, expect, it } from "vitest";
import { hasMuted, muteUser, unmuteUser } from "./mute";
import type { MuteDeps } from "./ports";

const ME = { id: "11111111-1111-4111-8111-111111111111" };
const A = "22222222-2222-4222-8222-222222222222";
const MISSING = "44444444-4444-4444-8444-444444444444";

function setup() {
  const muted = new Set<string>();
  const deps: MuteDeps = {
    mutes: {
      async insert(_, mutedId) {
        if (mutedId === MISSING) return "not_found";
        muted.add(mutedId);
        return "ok";
      },
      async delete(_, mutedId) {
        muted.delete(mutedId);
      },
      async exists(_, mutedId) {
        return muted.has(mutedId);
      },
      async list() {
        return [];
      },
    },
  };
  return { deps, muted };
}

const isMuted = async (deps: MuteDeps) => {
  const result = await hasMuted(deps, ME, { profileId: A });
  return result.ok && result.value.muted;
};

describe("silenciar", () => {
  it("silencia, repete sem erro e desfaz", async () => {
    const s = setup();
    expect((await muteUser(s.deps, ME, { profileId: A })).ok).toBe(true);
    expect((await muteUser(s.deps, ME, { profileId: A })).ok).toBe(true);
    expect(await isMuted(s.deps)).toBe(true);
    expect((await unmuteUser(s.deps, ME, { profileId: A })).ok).toBe(true);
    expect(await isMuted(s.deps)).toBe(false);
  });

  it("recusa a si mesmo, pessoa inexistente e entrada inválida", async () => {
    const s = setup();
    const codes = await Promise.all(
      [ME.id, MISSING, "x"].map(async (profileId) => {
        const result = await muteUser(s.deps, ME, { profileId });
        return result.ok ? null : result.error.code;
      }),
    );
    expect(codes).toEqual([
      "CANNOT_MUTE_SELF",
      "PROFILE_NOT_FOUND",
      "INVALID_INPUT",
    ]);
    expect(s.muted.size).toBe(0);
  });
});
