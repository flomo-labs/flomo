import { getTranslations } from "next-intl/server";
import { Card } from "@/components/ui/card";
import { getLibraryState } from "../_library/state";
import { getComparisonLabels } from "./comparison-labels";
import { RatingComparison } from "./rating-comparison";
import { getRatingControlLabels } from "./rating-labels";
import { RatingControl } from "./rating-control";
import { getUserRatings } from "./state";

// Nota do usuário num filme ou episódio, na página do título. Só aparece para
// quem entrou e já assistiu o item (ou ainda tem nota dele, para poder
// removê-la); o convite para entrar fica no botão de marcar.
export async function RatingSlot({
  titleId,
  episodeId,
  showLabel = false,
  layout = "row",
}: {
  titleId: string;
  // Ausente = nota do filme.
  episodeId?: string;
  // Escreve "Sua nota" acima das estrelas (ficha do título).
  showLabel?: boolean;
  // `page`: estrelas grandes da tela do episódio (#561).
  layout?: "row" | "page";
}) {
  const view = await getLibraryState(titleId);
  if (view.kind !== "ok") return null;
  const watched = view.state.watched.some(
    (w) => w.episodeId === (episodeId ?? null),
  );
  const ratings = await getUserRatings(titleId);
  if (!ratings) return null;
  const mine = ratings.find((r) => r.episodeId === (episodeId ?? null));
  if (!watched && !mine) return null;

  const t = await getTranslations("Rating");
  const target = episodeId ? { episodeId } : { titleId };
  const labels = await getRatingControlLabels(mine?.halfStars ?? null);
  const control = (
    <RatingControl
      target={target}
      value={mine?.halfStars ?? null}
      canRate={watched}
      layout={layout}
      labels={labels}
    />
  );
  if (!showLabel) return control;
  if (layout === "page") {
    // Tela do título (#928): "Sua nota" à esquerda e as estrelas à direita,
    // num cartão secundário.
    return (
      <Card
        variant="raised"
        padding="lg"
        className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
      >
        <p className="font-medium">{t("group")}</p>
        {control}
        {/* "Não sei que nota dar" (#286): só na tela do filme e na do
            episódio, e só para o que foi assistido. */}
        {watched ? (
          <div className="flex basis-full justify-center lg:justify-start">
            <RatingComparison
              target={target}
              starLabels={labels.stars}
              labels={await getComparisonLabels(
                episodeId ? "episode" : "movie",
              )}
            />
          </div>
        ) : null}
      </Card>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <p className="text-sm font-medium">{t("group")}</p>
      {control}
    </div>
  );
}
