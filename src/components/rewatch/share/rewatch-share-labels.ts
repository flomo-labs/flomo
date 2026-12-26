import type { RewatchText } from "../format";
import type { RewatchShareLabels } from "./rewatch-share";

export function rewatchShareLabels(
  { t }: RewatchText,
  // "Compartilhar" nos stories, "Compartilhar meu perfil" no perfil.
  open: "open" | "openProfile",
): RewatchShareLabels {
  return {
    open: t(`share.${open}`),
    title: t("share.title"),
    medal: t("share.medal"),
    original: t("share.original"),
    singleColor: t("share.singleColor"),
    showName: t("share.showName"),
    showRating: t("share.showRating"),
    preview: t("share.preview"),
    loading: t("share.loading"),
    share: t("share.share"),
    download: t("share.download"),
    retry: t("share.retry"),
    failed: t("share.failed"),
    shareFailed: t("share.shareFailed"),
  };
}
