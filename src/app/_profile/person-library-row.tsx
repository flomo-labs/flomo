import { useTranslations } from "next-intl";
import { LibraryProgress } from "@/components/catalog/library-progress";
import { PosterRow } from "@/components/catalog/poster-row";
import type { PersonLibraryItem } from "@/domain/library/person-library";
import { progressTone } from "@/domain/library/progress-tone";
import { formatStars } from "@/domain/rating/format";

// Linha de um título da biblioteca de outra pessoa (visão Lista).
export function PersonLibraryRow({ item }: { item: PersonLibraryItem }) {
  const t = useTranslations();
  const parts = [t(`LibraryPage.status.${item.status}`)];
  if (item.halfStars !== null) {
    parts.push(
      t("Profile.personRating", { stars: formatStars(item.halfStars) }),
    );
  }
  return (
    <PosterRow
      href={`/titulo/${item.titleId}`}
      posterPath={item.posterPath}
      posterAlt={t("Title.poster", { title: item.title })}
      size="sm"
      centered
    >
      <span className="line-clamp-2 text-sm font-medium break-words">
        {item.title}
      </span>
      {item.progressPercent !== null ? (
        <LibraryProgress
          value={item.progressPercent}
          tone={progressTone(
            item.status,
            item.seriesEnded,
            item.progressPercent === 100,
          )}
          label={t("LibraryPage.progressLabel", { title: item.title })}
        />
      ) : null}
      <span className="text-xs text-muted-foreground">{parts.join(" · ")}</span>
    </PosterRow>
  );
}
