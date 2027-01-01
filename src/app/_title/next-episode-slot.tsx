import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { WatchControl } from "@/app/_library/watch-control";
import { getWatchControlLabels } from "@/app/_library/watch-labels";
import { listTitleEpisodes } from "@/app/_catalog/gateway";
import { getLibraryState, getUnwatchedEpisodes } from "@/app/_library/state";
import { CATALOG_COUNTRY } from "@/domain/catalog/types";
import { todayIn } from "@/domain/library/watch-date";

// Ação principal da série (#1217): marca o primeiro episódio lançado que falta,
// sem abrir a temporada. Sem login ou sem episódio por ver, fica `fallback` (o
// botão de biblioteca com o nome).
export async function NextEpisodeSlot({
  titleId,
  fallback,
  bookmark,
}: {
  titleId: string;
  fallback: ReactNode;
  // Botão redondo de biblioteca, ao lado do de marcar.
  bookmark: ReactNode;
}) {
  const view = await getLibraryState(titleId);
  if (view.kind !== "ok") return fallback;
  const unwatched = (await getUnwatchedEpisodes(titleId)) ?? [];
  const regular = unwatched
    .filter((e) => e.seasonNumber > 0)
    .sort(
      (a, b) =>
        a.seasonNumber - b.seasonNumber || a.episodeNumber - b.episodeNumber,
    );
  const next = regular[0];
  if (!next) return fallback;
  const list = await listTitleEpisodes(titleId);
  const episode = list.ok
    ? list.value[next.seasonNumber]?.find(
        (e) => e.episodeNumber === next.episodeNumber,
      )
    : undefined;
  if (!episode) return fallback;
  const [t, labels] = await Promise.all([
    getTranslations("Title"),
    getWatchControlLabels({
      kind: "episode",
      hasAirDate: Boolean(episode.airDate),
      previousUnwatched: 0,
    }),
  ]);
  return (
    <>
      <div className="min-w-0 flex-1">
        <WatchControl
          key={episode.id}
          layout="page"
          kind="episode"
          targetId={episode.id}
          today={todayIn(CATALOG_COUNTRY, new Date())}
          releaseDate={episode.airDate}
          labels={{
            ...labels,
            markWatched: t("markNext", {
              season: next.seasonNumber,
              episode: next.episodeNumber,
            }),
          }}
        />
      </div>
      {bookmark}
    </>
  );
}
