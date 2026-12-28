import "server-only";
import { getTranslations } from "next-intl/server";
import { MAX_ROUNDS } from "@/domain/rating/comparison-search";
import type { ComparisonLabels } from "./rating-comparison";

export async function getComparisonLabels(
  kind: "movie" | "episode",
): Promise<ComparisonLabels> {
  const t = await getTranslations("Comparison");
  return {
    trigger: t("trigger"),
    close: t("close"),
    question: t(`question.${kind}`),
    rounds: Array.from({ length: MAX_ROUNDS }, (_, i) =>
      t("round", { round: i + 1, max: MAX_ROUNDS }),
    ),
    same: t("same"),
    skip: t("skip"),
    suggestion: t("suggestion"),
    save: t("save"),
    notNow: t("notNow"),
    // Modelo cru: os números só se conhecem depois da resposta.
    insufficient: t.raw(`insufficient.${kind}`) as string,
    inconclusive: t("inconclusive"),
    loading: t("loading"),
    retry: t("retry"),
    failed: t("failed"),
  };
}
