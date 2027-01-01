import { getTranslations } from "next-intl/server";
import { TitleMenu } from "@/components/catalog/title-menu";
import { getStoryShareLabels } from "@/components/story/story-share-labels";
import { loadRoles } from "../_early-access/admin";
import { currentRound, watchedInRound } from "@/domain/library/rounds";
import { getLibraryState, getUnwatchedEpisodes } from "../_library/state";
import { getUserRatings } from "../_ratings/state";

// Menu "..." do cabeçalho do título (#928). Visitante só compartilha; quem
// entrou e tem o título na biblioteca também oculta e remove, e quem marcou o
// filme como assistido compartilha o story. Quem administra corrige os gêneros
// e a categoria (só esconde o item: a ação e o banco conferem o cargo de novo).
export async function TitleMenuSlot({
  titleId,
  title,
  isMovie,
  triggerClassName,
}: {
  triggerClassName?: string;
  titleId: string;
  title: string;
  isMovie: boolean;
}) {
  const [t, tl, tg, tc, tn, view, roles] = await Promise.all([
    getTranslations("Title"),
    getTranslations("Library"),
    getTranslations("GenreCorrection"),
    getTranslations("CategoryCorrection"),
    getTranslations("Category"),
    getLibraryState(titleId),
    loadRoles(),
  ]);
  const inLibrary = view.kind === "ok" && view.state.status != null;
  // Filme visto é o registro sem episódio; série compartilha pelo episódio.
  const watchedMovie =
    isMovie &&
    view.kind === "ok" &&
    view.state.watched.some((w) => w.episodeId === null);
  // Rodadas (#91): começar com tudo o que saiu já visto; cancelar enquanto a
  // rodada atual não tem nada marcado.
  let rewatch: { start?: boolean; cancel?: boolean } = {};
  if (!isMovie && view.kind === "ok") {
    const inRound = currentRound(view.state) > 1;
    const seen = watchedInRound(view.state).some((w) => w.episodeId);
    const pending = await getUnwatchedEpisodes(titleId);
    if (inRound && !seen) rewatch = { cancel: true };
    else if (seen && pending?.length === 0) rewatch = { start: true };
  }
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
      triggerClassName={triggerClassName}
      titleId={titleId}
      title={title}
      inLibrary={inLibrary}
      hidden={view.kind === "ok" && view.state.hidden}
      story={story}
      rewatch={{
        start: !rewatch.start
          ? undefined
          : {
              item: t("rewatchStart"),
              title: t("rewatchTitle"),
              hint: t("rewatchHint"),
              confirm: t("rewatchConfirm"),
              started: t("rewatchStarted"),
              undo: tl("undo"),
            },
        cancel: !rewatch.cancel ? undefined : t("rewatchCancel"),
      }}
      genreLabels={
        roles.includes("admin")
          ? {
              item: tg("item"),
              title: tg("title"),
              hint: tg("hint"),
              close: tg("close"),
              loading: tg("loading"),
              loadFailed: tg("loadFailed"),
              retry: tg("retry"),
              added: tg("added"),
              removed: tg("removed"),
              // `raw`: o "{genre}" é preenchido no navegador.
              addedToast: tg.raw("addedToast"),
              removedToast: tg.raw("removedToast"),
              undo: tg("undo"),
              failed: tg("failed"),
            }
          : undefined
      }
      categoryLabels={
        roles.includes("admin")
          ? {
              item: tc("item"),
              title: tc("title"),
              hint: tc("hint"),
              close: tc("close"),
              loading: tc("loading"),
              loadFailed: tc("loadFailed"),
              retry: tc("retry"),
              automatic: tc("automatic"),
              // `raw`: o "{category}" é preenchido no navegador.
              savedToast: tc.raw("savedToast"),
              undo: tc("undo"),
              failed: tc("failed"),
              names: {
                movie: tn("movie"),
                series: tn("series"),
                soap_opera: tn("soap_opera"),
                anime: tn("anime"),
                tv_show: tn("tv_show"),
                documentary: tn("documentary"),
              },
            }
          : undefined
      }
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
