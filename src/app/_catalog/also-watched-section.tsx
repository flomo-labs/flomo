import { getTranslations } from "next-intl/server";
import { ShelfSection } from "@/components/catalog/shelf-section";
import { TitleShelf } from "@/components/catalog/title-shelf";
import { getTitlePosterActions } from "./poster-actions";
import { getAlsoWatchedForMe } from "./recommendation";
import { MEDIA_SEGMENTS, type MediaSegment } from "./segments";

// "Quem viu X também viu" (#1203): só para quem entrou e tem histórico. Some
// sem pessoas suficientes em comum.
export async function AlsoWatchedSection({
  media,
  labels,
}: {
  media: MediaSegment;
  labels: { expandLabel: string; collapseLabel: string };
}) {
  const wanted = MEDIA_SEGMENTS[media];
  const list = await getAlsoWatchedForMe(wanted === "all" ? undefined : wanted);
  if (!list) return null;
  const t = await getTranslations("Discover");
  const title = await getTranslations("Title");
  const actions = await getTitlePosterActions(list.items);
  return (
    <ShelfSection
      id="also_watched"
      title={t("shelf.alsoWatched", { title: list.seedTitle })}
      {...labels}
    >
      <TitleShelf
        items={list.items.map((i, index) => ({
          ...i,
          action: actions[index],
          posterAlt: title("poster", { title: i.name }),
        }))}
      />
    </ShelfSection>
  );
}
