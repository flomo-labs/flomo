import { getTranslations } from "next-intl/server";
import { ActivityDrawer } from "@/components/activity/activity-drawer";
import { featureEnabled } from "../_early-access/feature";

// Botão do drawer de atividade no cabeçalho (#722). Só aparece para quem
// entrou e tem a funcionalidade `atividade-amigos` liberada.
export async function ActivityDrawerHost() {
  if (!(await featureEnabled("atividade-amigos"))) return null;
  const t = await getTranslations("FriendActivity");
  return (
    <ActivityDrawer
      labels={{
        open: t("open"),
        close: t("close"),
        title: t("title"),
        description: t("description"),
        empty: t("empty"),
        emptyLink: t("emptyLink"),
        loadMore: t("loadMore"),
        error: t("error"),
        retry: t("retry"),
        loading: t("loading"),
      }}
    />
  );
}
