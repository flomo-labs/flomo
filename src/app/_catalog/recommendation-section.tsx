import { getTranslations } from "next-intl/server";
import { Shelf } from "@/components/catalog/shelf";
import { ShelfSection } from "@/components/catalog/shelf-section";
import { getRecommendation } from "./recommendation";
import { MEDIA_SEGMENTS, type MediaSegment } from "./segments";

// "Porque você assistiu X" (#1201): só para quem entrou e tem histórico. Com o
// tipo filtrado na barra, some quando o título de partida é do outro tipo.
export async function RecommendationSection({
  media,
  labels,
}: {
  media: MediaSegment;
  labels: { expandLabel: string; collapseLabel: string };
}) {
  const recommendation = await getRecommendation();
  if (!recommendation) return null;
  const wanted = MEDIA_SEGMENTS[media];
  if (wanted !== "all" && recommendation.mediaType !== wanted) return null;
  const t = await getTranslations("Discover");
  return (
    <ShelfSection
      id="because_you_watched"
      title={t("shelf.becauseYouWatched", { title: recommendation.seedTitle })}
      {...labels}
    >
      <Shelf items={recommendation.items} />
    </ShelfSection>
  );
}
