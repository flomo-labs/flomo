import { describe, expect, it } from "vitest";
import type { ModeratorPermission } from "@/contracts/moderation";
import type { Moderator, RoleRepository, RolesDeps } from "./ports";
import {
  assignModerator,
  listModerators,
  grantPermission,
  loadPermissions,
  loadStaffRoles,
  removeModerator,
  revokePermission,
} from "./roles";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

function world(roles: Record<string, "admin" | "moderator">) {
  const handles: Record<string, string> = { ana: OTHER, eu: ME };
  const rows = new Map(Object.entries(roles));
  const perms = new Map<string, Set<ModeratorPermission>>();
  const repo: RoleRepository = {
    async isAdmin() {
      return rows.get(ME) === "admin";
    },
    async isModerator() {
      return rows.has(ME);
    },
    async listModerators() {
      return [...rows]
        .filter(([, r]) => r === "moderator")
        .map(
          ([userId]): Moderator => ({
            userId,
            profile: null,
            permissions: [...(perms.get(userId) ?? [])],
            createdAt: new Date(0),
          }),
        );
    },
    async assignModerator(handle) {
      const id = handles[handle];
      if (!id) return "not_found";
      if (id === ME) return "self";
      if (rows.has(id) && rows.get(id) !== "moderator") return "not_found";
      rows.set(id, "moderator");
      return "ok";
    },
    async removeModerator(userId) {
      if (userId === ME) return "self";
      perms.delete(userId);
      return rows.get(userId) === "moderator" && rows.delete(userId)
        ? "ok"
        : "not_found";
    },
    async myPermissions() {
      return [...(perms.get(ME) ?? [])];
    },
    async grantPermission(userId, permission) {
      if (rows.get(userId) !== "moderator") return "not_found";
      perms.set(userId, (perms.get(userId) ?? new Set()).add(permission));
      return "ok";
    },
    async revokePermission(userId, permission) {
      return perms.get(userId)?.delete(permission) ? "ok" : "not_found";
    },
  };
  const deps: RolesDeps = { roles: repo };
  return { deps, rows, perms };
}

describe("cargos de moderação (#671)", () => {
  it("loadStaffRoles: visitante e pessoa comum sem cargo; admin também modera", async () => {
    expect(await loadStaffRoles(world({}).deps, null)).toEqual([]);
    expect(await loadStaffRoles(world({}).deps, { id: ME })).toEqual([]);
    expect(
      await loadStaffRoles(world({ [ME]: "moderator" }).deps, { id: ME }),
    ).toEqual(["moderator"]);
    expect(
      await loadStaffRoles(world({ [ME]: "admin" }).deps, { id: ME }),
    ).toEqual(["admin", "moderator"]);
  });

  it("quem não é admin recebe FORBIDDEN em tudo, moderador inclusive", async () => {
    const { deps } = world({ [ME]: "moderator" });
    for (const r of [
      await listModerators(deps),
      await assignModerator(deps, "ana"),
      await removeModerator(deps, OTHER),
    ]) {
      expect(r).toMatchObject({ ok: false, error: { code: "FORBIDDEN" } });
    }
  });

  it("admin atribui por nome de usuário (sem diferenciar maiúsculas) e remove", async () => {
    const { deps, rows } = world({ [ME]: "admin" });
    expect(await assignModerator(deps, " Ana ")).toEqual({
      ok: true,
      value: {},
    });
    expect(rows.get(OTHER)).toBe("moderator");
    const list = await listModerators(deps);
    expect(list.ok && list.value.moderators.map((m) => m.userId)).toEqual([
      OTHER,
    ]);
    expect(await removeModerator(deps, OTHER)).toEqual({ ok: true, value: {} });
    expect(rows.has(OTHER)).toBe(false);
  });

  it("recusa entrada inválida, pessoa inexistente, o próprio cargo e outro admin", async () => {
    const { deps } = world({ [ME]: "admin", [OTHER]: "admin" });
    expect(await assignModerator(deps, "")).toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
    expect(await assignModerator(deps, 42)).toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
    expect(await assignModerator(deps, "ninguem")).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    expect(await assignModerator(deps, "eu")).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
    expect(await assignModerator(deps, "ana")).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    expect(await removeModerator(deps, ME)).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
    expect(await removeModerator(deps, "x")).toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
    expect(await removeModerator(deps, OTHER)).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });
});

describe("permissões de moderação (#671)", () => {
  it("admin tem todas; moderador, as que recebeu; sem papel, nenhuma", async () => {
    const adm = world({ [ME]: "admin" });
    expect(await loadPermissions(adm.deps, { id: ME })).toEqual([
      "reports",
      "curation",
      "sanctions",
      "ideas",
    ]);
    const mod = world({ [ME]: "moderator" });
    expect(await loadPermissions(mod.deps, { id: ME })).toEqual([]);
    mod.perms.set(ME, new Set(["reports"]));
    expect(await loadPermissions(mod.deps, { id: ME })).toEqual(["reports"]);
    expect(await loadPermissions(world({}).deps, null)).toEqual([]);
  });

  it("só admin dá e tira; moderador não se dá permissão", async () => {
    const mod = world({ [ME]: "moderator" });
    const input = { userId: ME, permission: "reports" };
    expect(await grantPermission(mod.deps, input)).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
    expect(await revokePermission(mod.deps, input)).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
  });

  it("admin dá a moderador, repete sem erro, tira e valida a entrada", async () => {
    const { deps, perms } = world({ [ME]: "admin", [OTHER]: "moderator" });
    const input = { userId: OTHER, permission: "curation" };
    expect(await grantPermission(deps, input)).toEqual({ ok: true, value: {} });
    expect(await grantPermission(deps, input)).toEqual({ ok: true, value: {} });
    expect([...(perms.get(OTHER) ?? [])]).toEqual(["curation"]);
    expect(await revokePermission(deps, input)).toEqual({
      ok: true,
      value: {},
    });
    expect(await revokePermission(deps, input)).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    expect(
      await grantPermission(deps, { userId: OTHER, permission: "tudo" }),
    ).toMatchObject({ error: { code: "INVALID_INPUT" } });
    expect(
      await grantPermission(deps, { userId: "x", permission: "reports" }),
    ).toMatchObject({ error: { code: "INVALID_INPUT" } });
  });

  it("quem não é moderador não recebe permissão", async () => {
    const { deps } = world({ [ME]: "admin" });
    expect(
      await grantPermission(deps, { userId: OTHER, permission: "reports" }),
    ).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});
