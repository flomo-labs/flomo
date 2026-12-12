import { asc, eq, inArray, sql } from "drizzle-orm";
import {
  MODERATOR_PERMISSIONS,
  type ModeratorPermission,
} from "@/contracts/moderation";
import type { RoleRepository } from "@/domain/roles/ports";
import type { ProfileSummary } from "@/domain/early-access/ports";
import type { Tx } from "./client";
import { moderatorPermissions, userRoles } from "./schema";

// Recebe a transação do `withUser`, nunca o cliente direto (ADR-003). Quem pode
// o quê é decidido pelo banco (migration 0070): este repositório não confere
// cargo.
const known = new Set<string>(MODERATOR_PERMISSIONS);
const onlyKnown = (keys: string[]) =>
  keys.filter((k): k is ModeratorPermission => known.has(k));

export function createRoleRepository(tx: Tx): RoleRepository {
  const flag = async (query: ReturnType<typeof sql>) => {
    const [row] = await tx.execute<{ ok: boolean }>(query);
    return row?.ok === true;
  };
  return {
    isAdmin: () => flag(sql`select app.is_admin() as ok`),
    isModerator: () => flag(sql`select app.is_moderator() as ok`),

    async listModerators() {
      const rows = await tx
        .select()
        .from(userRoles)
        .where(inArray(userRoles.role, ["moderator"]))
        .orderBy(asc(userRoles.createdAt));
      if (rows.length === 0) return [];
      // Mesma função de resumo da administração (0045), só para `admin`.
      const summaries = await tx.execute<{
        id: string;
        handle: string;
        display_name: string | null;
        avatar_url: string | null;
      }>(
        sql`select * from app.admin_profile_summaries(array[${sql.join(
          rows.map((r) => sql`${r.userId}::uuid`),
          sql`, `,
        )}]::uuid[])`,
      );
      const byId = new Map<string, ProfileSummary>(
        summaries.map((s) => [
          s.id,
          {
            handle: s.handle,
            displayName: s.display_name,
            avatarUrl: s.avatar_url,
          },
        ]),
      );
      const perms = await tx.select().from(moderatorPermissions);
      return rows.map((r) => ({
        userId: r.userId,
        profile: byId.get(r.userId) ?? null,
        permissions: onlyKnown(
          perms.filter((p) => p.userId === r.userId).map((p) => p.permission),
        ),
        createdAt: r.createdAt,
      }));
    },

    async assignModerator(handle) {
      const [row] = await tx.execute<{ r: "ok" | "not_found" | "self" }>(
        sql`select app.moderator_assign(${handle}) as r`,
      );
      return row?.r ?? "not_found";
    },

    async removeModerator(userId) {
      const [row] = await tx.execute<{ r: "ok" | "not_found" | "self" }>(
        sql`select app.moderator_remove(${userId}::uuid) as r`,
      );
      return row?.r ?? "not_found";
    },

    async myPermissions() {
      const rows = await tx
        .select({ permission: moderatorPermissions.permission })
        .from(moderatorPermissions)
        .where(
          eq(moderatorPermissions.userId, sql`(select app.current_user_id())`),
        );
      return onlyKnown(rows.map((r) => r.permission));
    },

    async grantPermission(userId, permission) {
      const [row] = await tx.execute<{ r: "ok" | "not_found" | "invalid" }>(
        sql`select app.moderator_grant(${userId}::uuid, ${permission}) as r`,
      );
      return row?.r === "ok" ? "ok" : "not_found";
    },

    async revokePermission(userId, permission) {
      const [row] = await tx.execute<{ r: "ok" | "not_found" }>(
        sql`select app.moderator_revoke(${userId}::uuid, ${permission}) as r`,
      );
      return row?.r === "ok" ? "ok" : "not_found";
    },
  };
}
