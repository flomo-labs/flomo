import { getTranslations } from "next-intl/server";
import { ShelfSection } from "@/components/catalog/shelf-section";
import { TitleShelf } from "@/components/catalog/title-shelf";
import { getTitlePosterActions } from "./poster-actions";
import { SHELF_SIZE } from "@/domain/catalog/types";
import { getPopularTitles } from "./popular-titles";
import { MEDIA_SEGMENTS, type MediaSegment } from "./segments";

// "Populares no Flomo" (#1201). Some sem dados.
export async function PopularSection({
  media,
  labels,
}: {
  media: MediaSegment;
  labels: { expandLabel: string; collapseLabel: string };
}) {
  const wanted = MEDIA_SEGMENTS[media];
  const items = (await getPopularTitles())
    .filter((i) => wanted === "all" || i.mediaType === wanted)
    .slice(0, SHELF_SIZE);
  if (items.length === 0) return null;
  const t = await getTranslations("Discover");
  const title = await getTranslations("Title");
  const actions = await getTitlePosterActions(items);
  return (
    <ShelfSection id="popular" title={t("shelf.popular")} {...labels}>
      <TitleShelf
        items={items.map((i, index) => ({
          ...i,
          action: actions[index],
          posterAlt: title("poster", { title: i.name }),
        }))}
      />
    </ShelfSection>
  );
}
