import type { Reaction } from "@/contracts/reaction";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import type { RewatchText } from "../format";

// Os números do cartão do perfil, no último story e na imagem de compartilhar.
// Bloco sem dado não aparece.
export function cardFacts(
  recap: YearRecap,
  { t, time }: RewatchText,
  names: Record<Reaction, string>,
): { label: string; value: string }[] {
  const { watchTime, topSeries, topMovies, genres, reaction } = recap;
  return [
    watchTime && {
      label: t("stories.card.hours"),
      value: time(watchTime.minutes),
    },
    topSeries
      ? { label: t("stories.card.series"), value: topSeries[0].name }
      : topMovies && {
          label: t("stories.card.movie"),
          value: topMovies[0].name,
        },
    genres && { label: t("stories.card.genre"), value: genres.all[0].name },
    reaction && {
      label: t("stories.card.reaction"),
      value: names[reaction.reaction],
    },
  ].filter((fact) => !!fact);
}
