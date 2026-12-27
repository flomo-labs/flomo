import { and, eq, sql } from "drizzle-orm";
import type { MuteRepository } from "@/domain/mute/ports";
import type { Tx } from "./client";
import { mutes } from "./schema";

const FOREIGN_KEY_VIOLATION = "23503";

// O Drizzle embrulha o erro do driver em `cause`.
function isForeignKeyViolation(error: unknown): boolean {
  const code = (e: unknown) =>
    typeof e === "object" && e !== null && "code" in e ? e.code : undefined;
  return (
    code(error) === FOREIGN_KEY_VIOLATION ||
    (error instanceof Error && code(error.cause) === FOREIGN_KEY_VIOLATION)
  );
}

// Roda dentro do `withUser`: o RLS só deixa enxergar e mexer nas linhas de
// quem silenciou (migration 0104).
export function createMuteRepository(tx: Tx): MuteRepository {
  const pair = (muterId: string, mutedId: string) =>
    and(eq(mutes.muterId, muterId), eq(mutes.mutedId, mutedId));

  return {
    async insert(muterId, mutedId) {
      try {
        // Savepoint: a violação da chave estrangeira (perfil inexistente)
        // desfaz só este insert, e a transação do `withUser` segue utilizável.
        await tx.transaction(async (sp) => {
          await sp
            .insert(mutes)
            .values({ muterId, mutedId })
            .onConflictDoNothing();
        });
        return "ok" as const;
      } catch (error) {
        if (isForeignKeyViolation(error)) return "not_found" as const;
        throw error;
      }
    },

    async delete(muterId, mutedId) {
      await tx.delete(mutes).where(pair(muterId, mutedId));
    },

    async exists(muterId, mutedId) {
      const rows = await tx
        .select({ mutedId: mutes.mutedId })
        .from(mutes)
        .where(pair(muterId, mutedId));
      return rows.length > 0;
    },

    // Pela função `app.muted_profiles`: traz nome, handle e foto também de
    // perfil privado, e deixa de fora quem bloqueou o usuário.
    async list() {
      const rows = await tx.execute<{
        profile_id: string;
        handle: string;
        display_name: string | null;
        avatar_url: string | null;
        muted_at: Date | string;
      }>(sql`select * from app.muted_profiles()`);
      return [...rows].map((r) => ({
        profileId: r.profile_id,
        handle: r.handle,
        displayName: r.display_name,
        avatarUrl: r.avatar_url,
        mutedAt: new Date(r.muted_at),
      }));
    },
  };
}
