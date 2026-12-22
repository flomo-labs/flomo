import { getTranslations } from "next-intl/server";
import { TitleMenu } from "@/components/catalog/title-menu";
import { getLibraryState } from "../_library/state";

// Menu "..." do cabeçalho do título (#928). Visitante só compartilha; quem
// entrou e tem o título na biblioteca também oculta e remove.
export async function TitleMenuSlot({
  titleId,
  title,
}: {
  titleId: string;
  title: string;
}) {
  const [t, tl, view] = await Promise.all([
    getTranslations("Title"),
    getTranslations("Library"),
    getLibraryState(titleId),
  ]);
  const inLibrary = view.kind === "ok" && view.state.status != null;
  return (
    <TitleMenu
      titleId={titleId}
      title={title}
      inLibrary={inLibrary}
      hidden={view.kind === "ok" && view.state.hidden}
      labels={{
        menu: t("menu"),
        share: t("share"),
        shareCopied: t("shareCopied"),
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
