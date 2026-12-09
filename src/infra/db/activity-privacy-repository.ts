import { eq } from "drizzle-orm";
import type { ActivityPrivacy } from "@/contracts/activity-privacy";
import type { ActivityPrivacyRepository } from "@/domain/privacy/ports";
import type { Tx } from "./client";
import { accountPrivacy } from "./schema";

// Roda dentro do `withUser`: o RLS só deixa ler e gravar a linha do dono.
export function createActivityPrivacyRepository(
  tx: Tx,
): ActivityPrivacyRepository {
  return {
    async find(userId) {
      const [row] = await tx
        .select()
        .from(accountPrivacy)
        .where(eq(accountPrivacy.userId, userId))
        .limit(1);
      if (!row) return null;
      return {
        birthDate: row.birthDate,
        watched: row.shareWatched,
        ratings: row.shareRatings,
        likes: row.shareLikes,
        comments: row.shareComments,
      };
    },

    async save(userId, p: ActivityPrivacy) {
      const values = {
        birthDate: p.birthDate,
        shareWatched: p.watched,
        shareRatings: p.ratings,
        shareLikes: p.likes,
        shareComments: p.comments,
      };
      await tx
        .insert(accountPrivacy)
        .values({ userId, ...values })
        .onConflictDoUpdate({ target: accountPrivacy.userId, set: values });
    },
  };
}
