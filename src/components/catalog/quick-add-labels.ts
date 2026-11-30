import { getTranslations } from "next-intl/server";
import type { QuickAddLabels } from "./quick-add-button";

// Textos do atalho de adicionar à biblioteca, para as telas (servidor) que
// montam `QuickAddButton` ou o campo de busca com sugestões.
export async function getQuickAddLabels(): Promise<QuickAddLabels> {
  const t = await getTranslations("QuickAdd");
  const ts = await getTranslations("LibraryPage.status");
  return {
    add: t.raw("add"),
    remove: t.raw("remove"),
    state: t.raw("state"),
    addShort: t("addShort"),
    statuses: {
      watchlist: ts("watchlist"),
      watching: ts("watching"),
      paused: ts("paused"),
      watched: ts("watched"),
      dropped: ts("dropped"),
    },
    added: t.raw("added"),
    alreadyIn: t.raw("alreadyIn"),
    removed: t.raw("removed"),
    undo: t("undo"),
    failed: t("failed"),
  };
}
