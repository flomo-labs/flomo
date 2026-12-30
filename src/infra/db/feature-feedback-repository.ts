import { and, desc, eq, sql } from "drizzle-orm";
import type {
  FeedbackKind,
  WeeklyUseAnswer,
} from "@/contracts/feature-feedback";
import type { FeatureFeedbackRepository } from "@/domain/early-access/feedback-ports";
import type { Tx } from "./client";
import { loadProfileSummaries } from "./early-access-repository";
import { featureFeedback, featureUsageEvents } from "./schema";

const LIST_LIMIT = 500;

const toNumber = (value: string | number | null) =>
  value === null ? null : Number(value);

// Recebe a transação do `withUser` (ADR-003). Quem lê e grava o quê é decidido
// pelo banco (migration 0112).
export function createFeatureFeedbackRepository(
  tx: Tx,
): FeatureFeedbackRepository {
  return {
    async featuresInTest() {
      const rows = await tx.execute<{ key: string; name: string }>(
        sql`select key, name from app.early_access_features_in_test()`,
      );
      return rows.map((r) => ({ key: r.key, name: r.name }));
    },

    async add(userId, input) {
      const rows = await tx
        .insert(featureFeedback)
        .values({ userId, ...input })
        .onConflictDoNothing()
        .returning({ id: featureFeedback.id });
      return rows.length ? "ok" : "already_answered";
    },

    async hasCardAnswer(userId, featureKey) {
      const rows = await tx
        .select({ id: featureFeedback.id })
        .from(featureFeedback)
        .where(
          and(
            eq(featureFeedback.userId, userId),
            eq(featureFeedback.featureKey, featureKey),
            eq(featureFeedback.kind, "card"),
          ),
        )
        .limit(1);
      return rows.length > 0;
    },

    async addEvent(userId, featureKey, event) {
      await tx.insert(featureUsageEvents).values({ userId, featureKey, event });
    },

    async summary(featureKey) {
      const [row] = await tx.execute<{
        members: number;
        activated: number;
        completed: number;
        undone: number;
        responses: number;
        respondents: number;
        rating_average: string | null;
        rating_median: string | null;
        weekly_yes_percent: string | null;
      }>(sql`select * from app.feature_feedback_summary(${featureKey})`);
      return {
        members: row.members,
        activated: row.activated,
        completed: row.completed,
        undone: row.undone,
        responses: row.responses,
        respondents: row.respondents,
        ratingAverage: toNumber(row.rating_average),
        ratingMedian: toNumber(row.rating_median),
        weeklyYesPercent: toNumber(row.weekly_yes_percent),
      };
    },

    async list(featureKey) {
      const rows = await tx
        .select()
        .from(featureFeedback)
        .where(eq(featureFeedback.featureKey, featureKey))
        .orderBy(desc(featureFeedback.createdAt), desc(featureFeedback.id))
        .limit(LIST_LIMIT);
      const profiles = await loadProfileSummaries(tx, [
        ...new Set(rows.map((r) => r.userId)),
      ]);
      return rows.map((r) => ({
        id: r.id,
        profile: profiles.get(r.userId) ?? null,
        kind: r.kind as FeedbackKind,
        rating: r.rating,
        comment: r.comment,
        wouldUseWeekly: r.wouldUseWeekly as WeeklyUseAnswer | null,
        extraAnswer: r.extraAnswer,
        createdAt: r.createdAt,
      }));
    },
  };
}
