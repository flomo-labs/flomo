import { eq } from "drizzle-orm";
import type { LibraryPrivacyRepository } from "@/domain/privacy/ports";
import type { Tx } from "./client";
import { accountPrivacy } from "./schema";

// Roda dentro do `withUser`: o RLS só deixa ler e gravar a linha do dono.
export function createLibraryPrivacyRepository(
  tx: Tx,
): LibraryPrivacyRepository {
  return {
    async find(userId) {
      const [row] = await tx
        .select({
          birthDate: accountPrivacy.birthDate,
          open: accountPrivacy.libraryOpen,
          ratings: accountPrivacy.libraryShowRatings,
        })
        .from(accountPrivacy)
        .where(eq(accountPrivacy.userId, userId))
        .limit(1);
      if (!row) return null;
      return {
        birthDate: row.birthDate,
        privacy: { open: row.open, ratings: row.ratings },
      };
    },

    async save(userId, p) {
      const values = { libraryOpen: p.open, libraryShowRatings: p.ratings };
      await tx
        .insert(accountPrivacy)
        .values({ userId, ...values })
        .onConflictDoUpdate({ target: accountPrivacy.userId, set: values });
    },
  };
}
