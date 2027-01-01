import "server-only";
import { getTranslations } from "next-intl/server";
import type { WatchControlLabels } from "./watch-control";

// Textos do `WatchControl`, iguais na tela do episódio e na folha dos
// Seguintes. `previousUnwatched` entra nas frases que contam os anteriores;
// `hasAirDate` liga "No dia em que foi ao ar/do lançamento".
export async function getWatchControlLabels({
  kind,
  hasAirDate,
  previousUnwatched,
}: {
  kind: "episode" | "movie";
  hasAirDate: boolean;
  previousUnwatched: number;
}): Promise<WatchControlLabels> {
  const t = await getTranslations("Library");
  return {
    markWatched: t("markWatched"),
    markOnlyThis: t("markOnlyThis"),
    markWithPrevious: t("markWithPrevious", {
      count: previousUnwatched,
    }),
    previousTitle: t("previousTitle"),
    previousDescription: t("previousDescription", {
      count: previousUnwatched,
    }),
    cancel: t("cancel"),
    watchAgain: t("watchAgain"),
    watchedChoice: t(kind === "movie" ? "watchedChoiceMovie" : "watchedChoice"),
    back: t("back"),
    done: t("done"),
    editRecord: t("editRecord"),
    changeDate: t("changeDate"),
    historyOption: t("historyOption"),
    historyHint: t("historyHint"),
    history: t("history"),
    deleteRecord: t("deleteRecord"),
    deleteRecordConfirm: t("deleteRecordConfirm"),
    watched: t("watched"),
    watchedOn: t("watchedOn", { date: "{date}" }),
    watchedTimes: t("watchedTimes", { count: "{count}" }),
    watchedTimesSpoken: t("watchedTimesSpoken", { count: "{count}" }),
    unmark: t("unmark"),
    unmarkConfirm: t("unmarkConfirm"),
    today: t("today"),
    noDate: t("noDate"),
    pickDate: t("pickDate"),
    yesterday: t("yesterday"),
    weekAgo: t("weekAgo"),
    thisYear: t("thisYear"),
    beforeRelease: t("beforeRelease"),
    dateSaved: t("dateSaved", { date: "{date}" }),
    dateRemoved: t("dateRemoved"),
    airDate: hasAirDate
      ? t(kind === "movie" ? "onReleaseDate" : "onAirDate")
      : undefined,
    failed: t("failed"),
  };
}
