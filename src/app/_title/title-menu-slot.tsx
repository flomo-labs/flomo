import { getTranslations } from "next-intl/server";
import { TitleMenu } from "@/components/catalog/title-menu";
import { getStoryShareLabels } from "@/components/story/story-share-labels";
import { getLibraryState } from "../_library/state";
import { getUserRatings } from "../_ratings/state";

// Menu "..." do cabeçalho do título (#928). Visitante só compartilha; quem
// entrou e tem o título na biblioteca também oculta e remove, e quem marcou o
// filme como assistido compartilha o story.
export async function TitleMenuSlot({
  titleId,
  title,
  isMovie,
}: {
  titleId: string;
  title: string;
  isMovie: boolean;
}) {
  const [t, tl, view] = await Promise.all([
    getTranslations("Title"),
    getTranslations("Library"),
    getLibraryState(titleId),
  ]);
  const inLibrary = view.kind === "ok" && view.state.status != null;
  // Filme visto é o registro sem episódio; série compartilha pelo episódio.
  const watchedMovie =
    isMovie &&
    view.kind === "ok" &&
    view.state.watched.some((w) => w.episodeId === null);
  const story = watchedMovie
    ? {
        hasRating: Boolean(
          (await getUserRatings(titleId))?.some((r) => r.episodeId === null),
        ),
        labels: await getStoryShareLabels(),
      }
    : undefined;
  return (
    <TitleMenu
      titleId={titleId}
      title={title}
      inLibrary={inLibrary}
      hidden={view.kind === "ok" && view.state.hidden}
      story={story}
      labels={{
        menu: t("menu"),
        share: t("share"),
        shareCopied: t("shareCopied"),
        shareStory: t("shareStory"),
        hide: tl("hide"),
        unhide: tl("unhide"),
        remove: tl("removeFromLibrary"),
        removeHint: tl("removeFromLibraryHint"),
        cancel: tl("cancel"),
        failed: tl("failed"),
      }}
    />
  );
}
