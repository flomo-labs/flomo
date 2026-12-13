import { getTranslations } from "next-intl/server";
import type { NotificationsLabels } from "@/components/notifications/labels";

// Textos da central (#826), iguais no painel do sino e na página.
export async function loadNotificationsLabels(): Promise<NotificationsLabels> {
  const t = await getTranslations("Notificacoes");
  return {
    title: t("title"),
    open: t("open"),
    openUnreadOne: t("openUnreadOne"),
    openUnreadMany: t.raw("openUnreadMany") as string,
    close: t("close"),
    markAll: t("markAll"),
    viewAll: t("viewAll"),
    empty: t("empty"),
    emptyHint: t("emptyHint"),
    loading: t("loading"),
    error: t("error"),
    retry: t("retry"),
    loadMore: t("loadMore"),
    unread: t("unread"),
    markAllFailed: t("markAllFailed"),
    request: {
      accept: t("request.accept"),
      decline: t("request.decline"),
      acceptAria: t.raw("request.acceptAria") as string,
      declineAria: t.raw("request.declineAria") as string,
      accepted: t.raw("request.accepted") as string,
      declined: t.raw("request.declined") as string,
      failed: t("request.failed"),
    },
  };
}
