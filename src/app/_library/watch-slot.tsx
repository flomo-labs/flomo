import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { currentRound, watchedInRound } from "@/domain/library/rounds";
import { todayIn } from "@/domain/library/watch-date";
import { CATALOG_COUNTRY } from "@/domain/catalog/types";
import { cn } from "cn";
import { Icon } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";
import { watchDateLabel } from "@/lib/watch-date-label";
import { getLibraryState, getUnwatchedEpisodes } from "./state";
import { WatchControl } from "./watch-control";
import { PastRoundMark } from "./past-round-mark";
import { getWatchControlLabels } from "./watch-labels";

// Botão de marcar de um episódio ou do filme, na página do título. Lê o
// estado do usuário na requisição; sem login, convida a entrar.
export async function WatchSlot({
  kind,
  titleId,
  episodeId,
  position,
  hasAirDate = false,
  releaseDate,
  loginHref,
  layout = "row",
  round,
}: {
  kind: "episode" | "movie";
  titleId: string;
  episodeId?: string;
  // Posição do episódio, para contar os anteriores não vistos.
  position?: { seasonNumber: number; episodeNumber: number };
  // O catálogo tem a data de exibição do episódio ou de lançamento do filme:
  // só então "No dia em que foi ao ar/do lançamento" aparece ao editar a data.
  hasAirDate?: boolean;
  // AAAA-MM-DD de lançamento (filme) ou exibição (episódio), para avisar de
  // data anterior.
  releaseDate?: string | null;
  loginHref: string;
  // `page`: botão grande da tela do episódio (#561).
  layout?: "row" | "page";
  // Rodada anterior da série (#91): mostra o que foi visto nela, sem ações.
  round?: number;
}) {
  const t = await getTranslations("Library");
  const view = await getLibraryState(titleId);

  if (view.kind === "anonymous") {
    // Episódio: no lugar da frase (que espremia o texto no celular, #310), o
    // mesmo círculo de marcar do logado, sem texto visível, que leva a entrar.
    // `mt-0!` anula o espaçamento que a lista aplica a filhos que não são
    // `button`.
    if (layout === "page") {
      return (
        <Link
          href={loginHref}
          className={cn(
            buttonVariants({ size: "lg" }),
            "h-14 w-full gap-2 px-8 text-base font-bold",
          )}
        >
          <Icon name="check" className="size-5" />
          {t("signIn")}
        </Link>
      );
    }
    if (kind === "episode") {
      return (
        <Link
          href={loginHref}
          aria-label={t("signIn")}
          title={t("signIn")}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "size-touch self-center rounded-full",
          )}
        />
      );
    }
    return (
      <Link
        href={loginHref}
        className="text-sm text-accent-text hover:underline"
      >
        {t("signIn")}
      </Link>
    );
  }
  if (view.kind === "unavailable") {
    return <p className="text-sm text-muted-foreground">{t("unavailable")}</p>;
  }

  const shown = round ?? currentRound(view.state);
  const item = watchedInRound(view.state, shown).find(
    (w) => w.episodeId === (kind === "movie" ? null : episodeId),
  );
  if (shown < currentRound(view.state)) {
    return (
      <PastRoundMark
        dateLabel={item ? watchDateLabel(item.watchedAt, item.precision) : null}
        watchedLabel={t("watched")}
        unwatchedLabel={t("notWatched")}
      />
    );
  }
  // Só pergunta sobre os anteriores num episódio ainda não visto de série.
  let previousUnwatched = 0;
  if (kind === "episode" && position && !item) {
    const unwatched = (await getUnwatchedEpisodes(titleId)) ?? [];
    previousUnwatched = unwatched.filter(
      (e) =>
        position.seasonNumber > 0 &&
        (e.seasonNumber < position.seasonNumber ||
          (e.seasonNumber === position.seasonNumber &&
            e.episodeNumber < position.episodeNumber)),
    ).length;
  }
  return (
    <WatchControl
      layout={layout}
      previousUnwatched={previousUnwatched}
      kind={kind}
      targetId={kind === "movie" ? titleId : (episodeId ?? "")}
      watched={
        item
          ? {
              eventId: item.eventId,
              dateLabel: watchDateLabel(item.watchedAt, item.precision),
              records: item.records.map((r) => ({
                eventId: r.eventId,
                dateLabel: watchDateLabel(r.watchedAt, r.precision),
              })),
            }
          : undefined
      }
      today={todayIn(CATALOG_COUNTRY, new Date())}
      releaseDate={releaseDate}
      labels={await getWatchControlLabels({
        kind,
        hasAirDate,
        previousUnwatched,
      })}
    />
  );
}
