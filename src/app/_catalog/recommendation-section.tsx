import { getTranslations } from "next-intl/server";
import { Shelf } from "@/components/catalog/shelf";
import { ShelfSection } from "@/components/catalog/shelf-section";
import { getPosterActions } from "./poster-actions";
import { getRecommendation } from "./recommendation";
import { MEDIA_SEGMENTS, type MediaSegment } from "./segments";

// "Porque você assistiu X" (#1201): só para quem entrou e tem histórico. Com o
// tipo filtrado na barra, parte de um título daquele tipo.
export async function RecommendationSection({
  media,
  labels,
}: {
  media: MediaSegment;
  labels: { expandLabel: string; collapseLabel: string };
}) {
  const wanted = MEDIA_SEGMENTS[media];
  const recommendation = await getRecommendation(
    wanted === "all" ? undefined : wanted,
  );
  if (!recommendation) return null;
  const t = await getTranslations("Discover");
  return (
    <ShelfSection
      id="because_you_watched"
      title={t("shelf.becauseYouWatched", { title: recommendation.seedTitle })}
      {...labels}
    >
      <Shelf
        items={recommendation.items}
        actions={await getPosterActions(recommendation.items)}
      />
    </ShelfSection>
  );
}
