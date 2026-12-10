import { getTranslations } from "next-intl/server";
import { PosterCard } from "@/components/catalog/poster-card";
import type { PersonLibraryItem } from "@/domain/library/person-library";
import { formatStars } from "@/domain/rating/format";

// Cartão de um título da biblioteca de outra pessoa: pôster e nome, sem
// progresso. Na lista que mistura situações, `showStatus` mostra a situação;
// no filme, a nota (só vem quando a pessoa deixou as notas visíveis).
export async function PersonLibraryCard({
  item,
  showStatus = false,
}: {
  item: PersonLibraryItem;
  showStatus?: boolean;
}) {
  const t = await getTranslations();
  const parts: string[] = [];
  if (showStatus) parts.push(t(`LibraryPage.status.${item.status}`));
  if (item.halfStars !== null) {
    parts.push(
      t("Profile.personRating", { stars: formatStars(item.halfStars) }),
    );
  }
  return (
    <PosterCard
      href={`/titulo/${item.titleId}`}
      posterPath={item.posterPath}
      posterAlt={t("Title.poster", { title: item.title })}
      title={item.title}
    >
      {parts.length > 0 ? (
        <span className="text-xs text-muted-foreground">
          {parts.join(" · ")}
        </span>
      ) : null}
    </PosterCard>
  );
}
