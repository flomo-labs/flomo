import { eq } from "drizzle-orm";
import type { AppVersionSeenRepository } from "@/domain/app-version/ports";
import type { Tx } from "./client";
import { appVersionSeen } from "./schema";

// Recebe a transação do `withUser`, nunca o cliente direto (ADR-003). A ordem
// das versões e o "nunca volta" ficam no gatilho `app_version_seen_keep_newest`
// (migrations 0039 e 0040).
export function createAppVersionSeenRepository(
  tx: Tx,
): AppVersionSeenRepository {
  return {
    async get(userId) {
      const [row] = await tx
        .select({ version: appVersionSeen.version })
        .from(appVersionSeen)
        .where(eq(appVersionSeen.userId, userId))
        .limit(1);
      return row?.version ?? null;
    },

    async markSeen(userId, version) {
      await tx
        .insert(appVersionSeen)
        .values({ userId, version })
        .onConflictDoUpdate({
          target: appVersionSeen.userId,
          set: { version },
        });
    },

    async initialize(userId, version) {
      await tx
        .insert(appVersionSeen)
        .values({ userId, version })
        .onConflictDoNothing({ target: appVersionSeen.userId });
    },
  };
}
