import { describe, expect, it } from "vitest";
import {
  getProfilePage,
  updateProfile,
  watchedTime,
  watchedTimeFull,
} from "./profile-page";
import type { ProfileRepository, ProfileStats, ProfileView } from "./ports";

const OWNER = "11111111-1111-4111-8111-111111111111";
const VIEWER = "22222222-2222-4222-8222-222222222222";

const ANA: ProfileView = {
  id: OWNER,
  handle: "ana.silva",
  displayName: "Ana",
  bio: null,
  avatarUrl: null,
  isPrivate: false,
  canSeeDetails: true,
};
const STATS: ProfileStats = {
  seriesCount: 2,
  moviesCount: 3,
  episodesCount: 10,
  minutesWatched: 600,
  ratingsCount: 4,
};

// Repositório em memória: `visible` imita o app.profile_card (o que existe
// para o visitante).
function fakeProfiles(visible: ProfileView[]) {
  const updates: unknown[] = [];
  const repo: ProfileRepository = {
    isHandleTaken: async () => false,
    updateHandle: async () => "updated",
    findByHandle: async (handle) =>
      visible.find((p) => p.handle === handle) ?? null,
    getSocialLinks: async () => [],
    getMedalSource: async () => null,
    getStats: async (id) => (visible.some((p) => p.id === id) ? STATS : null),
    setAvatarUrl: async () => "updated" as const,
    updateDetails: async (userId, details) => {
      if (userId !== OWNER) return "not_found";
      updates.push(details);
      return "updated";
    },
  };
  return { repo, updates };
}

describe("getProfilePage", () => {
  it("traz as medalhas só quando pode ver os detalhes", async () => {
    const open = fakeProfiles([ANA]);
    open.repo.getMedalSource = async () => ({
      joinedAt: new Date("2026-05-01T12:00:00Z"),
      teams: [],
    });
    const seen = await getProfilePage(
      { profiles: open.repo },
      { id: OWNER },
      ANA.handle,
    );
    expect(seen.ok && seen.value.medals).toEqual([
      { kind: "edition", year: 2026 },
    ]);

    const locked = fakeProfiles([{ ...ANA, canSeeDetails: false }]);
    locked.repo.getMedalSource = open.repo.getMedalSource;
    const hidden = await getProfilePage(
      { profiles: locked.repo },
      { id: OWNER },
      ANA.handle,
    );
    expect(hidden.ok && hidden.value.medals).toEqual([]);
  });

  it("traz os links de redes só quando pode ver os detalhes", async () => {
    const links = [{ network: "x" as const, username: "ana" }];
    const open = fakeProfiles([ANA]);
    const calls: string[] = [];
    open.repo.getSocialLinks = async (id) => {
      calls.push(id);
      return links;
    };
    const seen = await getProfilePage(
      { profiles: open.repo },
      { id: VIEWER },
      "ana.silva",
    );
    expect(seen.ok && seen.value.socialLinks).toEqual(links);
    const locked = fakeProfiles([
      { ...ANA, isPrivate: true, canSeeDetails: false, bio: null },
    ]);
    locked.repo.getSocialLinks = async (id) => {
      calls.push(`locked:${id}`);
      return links;
    };
    const hidden = await getProfilePage(
      { profiles: locked.repo },
      { id: VIEWER },
      "ana.silva",
    );
    expect(hidden.ok && hidden.value.socialLinks).toEqual([]);
    expect(calls).toEqual([ANA.id]);
  });

  it("devolve perfil e números, com o handle da URL normalizado", async () => {
    const { repo } = fakeProfiles([ANA]);
    const result = await getProfilePage(
      { profiles: repo },
      { id: VIEWER },
      " Ana.Silva ",
    );
    expect(result).toEqual({
      ok: true,
      value: {
        profile: ANA,
        stats: STATS,
        socialLinks: [],
        medals: [],
        isOwn: false,
      },
    });
  });

  it("marca quando o visitante é o dono", async () => {
    const { repo } = fakeProfiles([ANA]);
    const result = await getProfilePage(
      { profiles: repo },
      { id: OWNER },
      "ana.silva",
    );
    expect(result.ok && result.value.isOwn).toBe(true);
  });

  it("aceita handle provisório", async () => {
    const provisional = { ...ANA, handle: "u_0a1b2c3d4e5f" };
    const { repo } = fakeProfiles([provisional]);
    const result = await getProfilePage(
      { profiles: repo },
      { id: VIEWER },
      "u_0a1b2c3d4e5f",
    );
    expect(result.ok).toBe(true);
  });

  it("perfil privado de outra pessoa: sem números, sem consultar a função", async () => {
    const locked = { ...ANA, isPrivate: true, canSeeDetails: false };
    const { repo } = fakeProfiles([locked]);
    let statsCalls = 0;
    const getStats = repo.getStats;
    repo.getStats = async (id) => {
      statsCalls += 1;
      return getStats(id);
    };
    const result = await getProfilePage(
      { profiles: repo },
      { id: VIEWER },
      "ana.silva",
    );
    expect(result).toEqual({
      ok: true,
      value: {
        profile: locked,
        stats: null,
        socialLinks: [],
        medals: [],
        isOwn: false,
      },
    });
    expect(statsCalls).toBe(0);
  });

  it("handle inexistente ou malformado dá PROFILE_NOT_FOUND", async () => {
    const { repo } = fakeProfiles([]);
    for (const handle of ["ana.silva", "../etc", "a".repeat(21), ""]) {
      const result = await getProfilePage(
        { profiles: repo },
        { id: VIEWER },
        handle,
      );
      expect(result).toEqual({
        ok: false,
        error: { code: "PROFILE_NOT_FOUND", message: "Perfil não encontrado." },
      });
    }
  });
});

describe("updateProfile", () => {
  it("valida e grava nome, bio e privacidade", async () => {
    const { repo, updates } = fakeProfiles([ANA]);
    const result = await updateProfile(
      { profiles: repo },
      { id: OWNER },
      {
        displayName: " Ana Silva ",
        bio: "",
        isPrivate: true,
      },
    );
    const expected = { displayName: "Ana Silva", bio: null, isPrivate: true };
    expect(result).toEqual({ ok: true, value: expected });
    expect(updates).toEqual([expected]);
  });

  it("devolve INVALID_INPUT sem gravar", async () => {
    const { repo, updates } = fakeProfiles([ANA]);
    const result = await updateProfile(
      { profiles: repo },
      { id: OWNER },
      {
        displayName: "n".repeat(51),
        bio: "",
        isPrivate: false,
      },
    );
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error.code).toBe("INVALID_INPUT");
    expect(updates).toEqual([]);
  });

  it("devolve PROFILE_NOT_FOUND quando não há perfil", async () => {
    const { repo } = fakeProfiles([ANA]);
    const result = await updateProfile(
      { profiles: repo },
      { id: VIEWER },
      {
        displayName: "",
        bio: "",
        isPrivate: false,
      },
    );
    expect(!result.ok && result.error.code).toBe("PROFILE_NOT_FOUND");
  });
});

describe("watchedTime", () => {
  const p = (unit: string, value: number) => ({ unit, value });

  it("usa minutos e horas até um dia", () => {
    expect(watchedTime(0)).toEqual({ primary: p("minutes", 0) });
    expect(watchedTime(-5)).toEqual({ primary: p("minutes", 0) });
    expect(watchedTime(59)).toEqual({ primary: p("minutes", 59) });
    expect(watchedTime(60)).toEqual({ primary: p("hours", 1) });
    expect(watchedTime(750)).toEqual({
      primary: p("hours", 12),
      secondary: p("minutes", 30),
    });
  });

  it("passa para dias, meses e anos quando as horas ficam grandes", () => {
    expect(watchedTime(24 * 60)).toEqual({ primary: p("days", 1) });
    expect(watchedTime(1084 * 60 + 20)).toEqual({
      primary: p("months", 1),
      secondary: p("days", 15),
    });
    expect(watchedTime(100 * 24 * 60 + 5 * 60)).toEqual({
      primary: p("months", 3),
      secondary: p("days", 10),
    });
    expect(watchedTime(400 * 24 * 60)).toEqual({
      primary: p("years", 1),
      secondary: p("months", 1),
    });
    expect(watchedTime(23 * 24 * 60 + 5 * 60)).toEqual({
      primary: p("days", 23),
      secondary: p("hours", 5),
    });
  });
});

describe("watchedTimeFull", () => {
  it("lista todas as unidades não zeradas, da maior para a menor", () => {
    const m = 30 * 1440 * 6 + 23 * 1440 + 4 * 60 + 12;
    expect(watchedTimeFull(m)).toEqual([
      { unit: "months", value: 6 },
      { unit: "days", value: 23 },
      { unit: "hours", value: 4 },
      { unit: "minutes", value: 12 },
    ]);
  });

  it("pula unidades zeradas e aceita zero", () => {
    expect(watchedTimeFull(1440 + 5)).toEqual([
      { unit: "days", value: 1 },
      { unit: "minutes", value: 5 },
    ]);
    expect(watchedTimeFull(0)).toEqual([{ unit: "minutes", value: 0 }]);
  });
});
