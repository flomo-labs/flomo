import { getTranslations } from "next-intl/server";
import { Icon } from "@/components/icon";
import { getStarLabels } from "./star-labels";
import { StarRating } from "./star-rating";
import { formatAverageStars } from "@/domain/rating/format";
import type { RatingAverage as Average } from "@/domain/rating/summary";
import { Card } from "@/components/ui/card";

// Média das notas de todos os usuários (de filme, temporada ou série), só o
// agregado: nunca a nota de alguém.
export async function RatingAverage({
  average,
  compact = false,
  card = false,
}: {
  // Na versão `card`, sem notas ainda (`null`) mostra "Sem notas ainda".
  average: Average | null;
  // Linha de apoio do episódio: estrela, média e quantidade em texto cinza.
  compact?: boolean;
  // Cartão em destaque da ficha do título: número grande e estrelas na cor de
  // nota, com a contagem de notas. Sem `card` nem `compact`, é o "★ 4,9" ao
  // lado do nome da temporada.
  card?: boolean;
}) {
  const t = await getTranslations("Rating");
  if (card) return <AverageCard average={average} t={t} />;
  if (!average) return null;
  const stars = formatAverageStars(average.average);
  return (
    <p
      className={
        compact
          ? "flex items-center gap-1 text-xs text-muted-foreground"
          : "flex items-center gap-1 text-sm font-semibold text-rating"
      }
    >
      <Icon name="star" filled aria-hidden className="size-3" />
      <span aria-hidden="true">
        {compact
          ? t("average", { average: stars, count: average.count })
          : stars}
      </span>
      <span className="sr-only">
        {t("averageAria", { average: stars, count: average.count })}
      </span>
    </p>
  );
}

type Translator = Awaited<ReturnType<typeof getTranslations<"Rating">>>;

// Cartão da média do Flomo na ficha do título. As estrelas leem a média e a
// contagem (`averageAria`); o número e o texto visíveis ficam escondidos do
// leitor de tela para não repetir.
async function AverageCard({
  average,
  t,
}: {
  average: Average | null;
  t: Translator;
}) {
  if (!average) {
    return (
      <Card
        variant="default"
        padding="lg"
        className="flex min-h-20 min-w-0 flex-col justify-center gap-1"
      >
        <p className="text-sm text-muted-foreground">{t("noRatings")}</p>
        <p className="text-xs text-muted-foreground">{t("flomoLabel")}</p>
      </Card>
    );
  }
  const stars = formatAverageStars(average.average);
  return (
    <Card
      variant="default"
      padding="lg"
      className="flex min-h-20 min-w-0 items-center gap-2.5"
    >
      <span
        aria-hidden="true"
        className="text-4xl leading-none font-bold text-rating sm:text-5xl"
      >
        {stars}
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <StarRating
          size="sm"
          value={average.average}
          labels={await getStarLabels(
            t("averageAria", { average: stars, count: average.count }),
          )}
        />
        <p aria-hidden="true" className="text-xs text-muted-foreground">
          {t("countInFlomo", { count: average.count })}
        </p>
      </div>
    </Card>
  );
}
