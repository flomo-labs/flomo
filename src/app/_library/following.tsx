import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/app/_auth/session";
import { listFollowing } from "@/domain/library/following";
import type { FollowingItem } from "@/domain/library/ports";
import { withUser } from "@/infra/db/client";
import { createLibraryRepository } from "@/infra/db/library-repository";
import { getCommentLabels } from "@/app/_comments/labels";
import { getReactionsPanelLabels } from "@/app/_reactions/reactions-section";
import { getComparisonLabels } from "@/app/_ratings/comparison-labels";
import { getRatingControlLabels } from "@/app/_ratings/rating-labels";
import { getWatchControlLabels } from "./watch-labels";
import type { FollowingLabels, FollowingRow } from "./following-list";

type Translate = Awaited<ReturnType<typeof getTranslations<"Following">>>;

function toRow(
  item: FollowingItem,
  t: Translate,
  poster: string,
): FollowingRow {
  const base = {
    titleId: item.titleId,
    mediaType: item.mediaType,
    title: item.title,
    posterPath: item.posterPath,
    posterAlt: poster,
    backdropPath: item.backdropPath,
    runtime: item.runtime ? t("runtime", { minutes: item.runtime }) : null,
  };
  if (item.next) {
    const { episodeId, seasonNumber, episodeNumber, episodeName } = item.next;
    const position = t("position", {
      season: seasonNumber,
      episode: episodeNumber,
    });
    return {
      ...base,
      href: `/titulo/${item.titleId}?temporada=${seasonNumber}`,
      position,
      episodeName: episodeName || null,
      episodeHref: `/episodio/${episodeId}`,
      season: item.seasonProgress && {
        ...item.seasonProgress,
        label: t("seasonProgress", item.seasonProgress),
      },
      mark: { kind: "episode", episodeId },
      markLabel: t("markEpisode", {
        title: item.title,
        season: seasonNumber,
        episode: episodeNumber,
      }),
      markedLabel: t("markedEpisode", {
        title: item.title,
        season: seasonNumber,
        episode: episodeNumber,
      }),
    };
  }
  return {
    ...base,
    href: `/titulo/${item.titleId}`,
    position: null,
    episodeName: null,
    episodeHref: null,
    season: null,
    mark: { kind: "movie", titleId: item.titleId },
    markLabel: t("markMovie", { title: item.title }),
    markedLabel: t("markedMovie", { title: item.title }),
  };
}

// Fila "Seguintes" do usuário logado, em lista reutilizável. `null` quando
// não há login ou não deu para ler; lista vazia quando não há nada na fila.
export async function loadFollowing(): Promise<FollowingRow[] | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  let items: FollowingItem[];
  try {
    const result = await withUser(user.claims, (tx) =>
      listFollowing(
        { library: createLibraryRepository(tx), now: () => new Date() },
        { id: user.id },
      ),
    );
    if (!result.ok) return null;
    items = result.value;
  } catch (error) {
    console.error("Falha ao ler os Seguintes:", error);
    return null;
  }
  const t = await getTranslations("Following");
  const tt = await getTranslations("Title");
  return items.map((item) =>
    toRow(item, t, tt("poster", { title: item.title })),
  );
}

export async function followingLabels(): Promise<FollowingLabels> {
  const t = await getTranslations("Following");
  return {
    sections: {
      sections: t("sections"),
      queue: t("queue"),
      soon: t("soon"),
    },
    upcoming: {
      groups: {
        today: t("upcoming.today"),
        tomorrow: t("upcoming.tomorrow"),
        week: t("upcoming.week"),
        later: t("upcoming.later"),
      },
      emptyTitle: t("upcoming.emptyTitle"),
      empty: t("upcoming.empty"),
      discover: t("search"),
      failed: t("upcoming.failed"),
      retry: t("upcoming.retry"),
      seeMore: t("seeMore"),
    },
    calendar: {
      today: t("upcoming.today"),
      previousWeek: t("upcoming.calendar.previousWeek"),
      nextWeek: t("upcoming.calendar.nextWeek"),
      oneRelease: t("upcoming.calendar.oneRelease"),
      manyReleases: t.raw("upcoming.calendar.manyReleases"),
      emptyDay: t("upcoming.calendar.emptyDay"),
      failed: t("upcoming.failed"),
      retry: t("upcoming.retry"),
    },
    views: {
      label: t("upcoming.views.label"),
      list: t("upcoming.views.list"),
      calendar: t("upcoming.views.calendar"),
    },
    filters: t("filters"),
    kinds: { both: t("kind.both"), tv: t("kind.tv"), movie: t("kind.movie") },
    emptyFilter: t("emptyFilter"),
    markFailed: t("markFailed"),
    seeMore: t("seeMore"),
    queueTitle: t("queueTitle"),
    movie: t("movie"),
    markWatched: t("markWatched"),
    watched: t("watched"),
    sheet: {
      watchEpisode: await getWatchControlLabels({
        kind: "episode",
        hasAirDate: true,
        previousUnwatched: 0,
      }),
      watchMovie: await getWatchControlLabels({
        kind: "movie",
        hasAirDate: true,
        previousUnwatched: 0,
      }),
      rating: await getRatingControlLabels(null),
      comparisonEpisode: await getComparisonLabels("episode"),
      comparisonMovie: await getComparisonLabels("movie"),
      noOverview: t("sheet.noOverview"),
      openEpisode: t("sheet.openEpisode"),
      openTitle: t("sheet.openTitle"),
      close: t("sheet.close"),
      loadFailed: t("sheet.loadFailed"),
      reactions: await getReactionsPanelLabels(),
      comment: {
        ...(await getCommentLabels()).form,
        submit: t("sheet.publish"),
      },
      writeComment: t("sheet.writeComment"),
      viewComment: t("sheet.viewComment"),
      commentPublished: t("sheet.commentPublished"),
    },
  };
}
