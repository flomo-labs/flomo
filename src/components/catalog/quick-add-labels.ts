import { getTranslations } from "next-intl/server";
import type { QuickAddLabels } from "./quick-add-button";
import type { TitleQuickActionsLabels } from "./title-quick-actions";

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

// Textos do menu "⋯" de ações rápidas dos resultados da busca.
export async function getTitleQuickActionsLabels(): Promise<TitleQuickActionsLabels> {
  const t = await getTranslations("QuickActions");
  const ts = await getTranslations("LibraryPage.status");
  return {
    trigger: t.raw("trigger"),
    current: t.raw("current"),
    hide: t("hide"),
    unhide: t("unhide"),
    paused: t("paused"),
    dropped: t("dropped"),
    remove: t("remove"),
    statuses: {
      watchlist: ts("watchlist"),
      watching: ts("watching"),
      paused: ts("paused"),
      watched: ts("watched"),
      dropped: ts("dropped"),
    },
    hidden: t.raw("hidden"),
    unhidden: t.raw("unhidden"),
    statusChanged: t.raw("statusChanged"),
    removed: t.raw("removed"),
    undo: t("undo"),
    failed: t("failed"),
  };
}
