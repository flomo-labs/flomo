import { asc, inArray, sql } from "drizzle-orm";
import type { RoleRepository } from "@/domain/roles/ports";
import type { ProfileSummary } from "@/domain/early-access/ports";
import type { Tx } from "./client";
import { userRoles } from "./schema";

// Recebe a transação do `withUser`, nunca o cliente direto (ADR-003). Quem pode
// o quê é decidido pelo banco (migration 0070): este repositório não confere
// cargo.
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
      return rows.map((r) => ({
        userId: r.userId,
        profile: byId.get(r.userId) ?? null,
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
  };
}
