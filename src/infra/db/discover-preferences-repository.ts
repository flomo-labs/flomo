import { eq } from "drizzle-orm";
import type { DiscoverPreferencesRepository } from "@/domain/catalog/discover-preferences";
import type { Tx } from "./client";
import { discoverPreferences } from "./schema";

// Roda dentro do `withUser`: o RLS só deixa ler e gravar a linha do dono.
export function createDiscoverPreferencesRepository(
  tx: Tx,
): DiscoverPreferencesRepository {
  return {
    async find(userId) {
      const [row] = await tx
        .select({
          order: discoverPreferences.orderIds,
          hidden: discoverPreferences.hiddenIds,
        })
        .from(discoverPreferences)
        .where(eq(discoverPreferences.userId, userId))
        .limit(1);
      return row ?? null;
    },

    async save(userId, preferences) {
      const values = {
        orderIds: preferences.order,
        hiddenIds: preferences.hidden,
      };
      await tx
        .insert(discoverPreferences)
        .values({ userId, ...values })
        .onConflictDoUpdate({
          target: discoverPreferences.userId,
          set: values,
        });
    },

    async remove(userId) {
      await tx
        .delete(discoverPreferences)
        .where(eq(discoverPreferences.userId, userId));
    },
  };
}
