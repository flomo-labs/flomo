import { getFormatter, getTranslations } from "next-intl/server";
import { getRatingSummary } from "@/app/_ratings/state";
import { StarRating } from "@/components/star-rating";
import { getStarLabels } from "@/components/star-labels";
import { formatAverageStars } from "@/domain/rating/format";

// Notas no cabeçalho do título (#1217): a média do Flomo com estrelas e número
// grande e, abaixo, a do TMDB com a escala. Sem nota, cada linha some.
export async function HeroRatings({
  titleId,
  tmdb,
}: {
  titleId: string;
  tmdb: { average: number; count: number } | null;
}) {
  const [t, format, summary] = await Promise.all([
    getTranslations("Rating"),
    getFormatter(),
    getRatingSummary(titleId),
  ]);
  const average = summary?.overall;
  const stars = average ? formatAverageStars(average.average) : null;
  const external = tmdb
    ? format.number(tmdb.average, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })
    : null;
  return (
    <>
      {average && stars ? (
        <div className="flex items-center gap-2">
          <StarRating
            size="sm"
            value={average.average}
            labels={await getStarLabels(
              t("averageAria", { average: stars, count: average.count }),
            )}
          />
          <span
            aria-hidden
            className="text-2xl leading-none font-bold text-rating"
          >
            {stars}
          </span>
          <span aria-hidden className="text-sm font-semibold">
            Flomo
          </span>
        </div>
      ) : null}
      {tmdb && external ? (
        <p className="text-xs text-muted-foreground">
          <span aria-hidden>TMDB {external}/10</span>
          <span className="sr-only">
            {t("tmdbAria", { average: external, count: tmdb.count })}
          </span>
        </p>
      ) : null}
    </>
  );
}
