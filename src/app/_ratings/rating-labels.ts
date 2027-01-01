import "server-only";
import { getTranslations } from "next-intl/server";
import { formatStars } from "@/domain/rating/format";
import { getStarLabels } from "@/components/star-labels";
import type { RatingControlLabels } from "./rating-control";

// Textos do `RatingControl`, iguais na tela do episódio e na folha dos
// Seguintes. `halfStars` é a nota atual, para o texto de leitura.
export async function getRatingControlLabels(
  halfStars: number | null,
): Promise<RatingControlLabels> {
  const t = await getTranslations("Rating");
  return {
    stars: await getStarLabels(
      halfStars !== null
        ? t("option", { stars: formatStars(halfStars) })
        : undefined,
    ),
    remove: t("remove"),
    done: t("done"),
    cancel: t("cancel"),
    failed: t("failed"),
    none: t("noneMine"),
  };
}
