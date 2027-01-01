import { useTranslations } from "next-intl";
import { LibraryProgress } from "@/components/catalog/library-progress";
import { PosterCard } from "@/components/catalog/poster-card";
import { progressTone } from "@/domain/library/progress-tone";
import type { PersonLibraryItem } from "@/domain/library/person-library";
import { formatStars } from "@/domain/rating/format";

// Cartão de um título da biblioteca de outra pessoa: pôster e nome. Na lista que mistura situações, `showStatus` mostra a situação;
// no filme, a nota (só vem quando a pessoa deixou as notas visíveis). Na série,
// a barra de andamento fica dentro do pôster, na parte inferior, com a cor da
// situação.
export function PersonLibraryCard({
  item,
  showStatus = false,
}: {
  item: PersonLibraryItem;
  showStatus?: boolean;
}) {
  const t = useTranslations();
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
      titleLines={1}
      hint={
        item.progressPercent !== null
          ? t("LibraryPage.progressPercent", { percent: item.progressPercent })
          : undefined
      }
      overlay={
        item.progressPercent !== null ? (
          <LibraryProgress
            overlay
            value={item.progressPercent}
            tone={progressTone(
              item.status,
              item.seriesEnded,
              item.progressPercent === 100,
            )}
            label={t("LibraryPage.progressLabelPercent", {
              title: item.title,
              percent: item.progressPercent,
            })}
          />
        ) : null
      }
    >
      {parts.length > 0 ? (
        <span className="text-xs text-muted-foreground">
          {parts.join(" · ")}
        </span>
      ) : null}
    </PosterCard>
  );
}
