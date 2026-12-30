import { getTranslations } from "next-intl/server";
import { cache } from "react";
import { ActivityDrawer } from "@/components/activity/activity-drawer";
import { featureEnabled } from "../_early-access/feature";

// Botão do drawer de atividade no cabeçalho (#722). Só aparece para quem
// entrou e tem a funcionalidade `atividade-amigos` liberada.
// O cabeçalho tem duas posições (dentro da pílula no celular e aba na borda
// direita no desktop); a chave é lida uma vez por requisição.
const enabled = cache(() => featureEnabled("atividade-amigos"));

export async function ActivityDrawerHost({
  placement,
}: {
  placement: "inline" | "edge";
}) {
  if (!(await enabled())) return null;
  const t = await getTranslations("FriendActivity");
  return (
    <ActivityDrawer
      placement={placement}
      labels={{
        open: t("open"),
        close: t("close"),
        title: t("title"),
        emptyTitle: t("emptyTitle"),
        empty: t("empty"),
        quietTitle: t("quietTitle"),
        quiet: t("quiet"),
        findPeople: t("findPeople"),
        loadMore: t("loadMore"),
        errorTitle: t("errorTitle"),
        error: t("error"),
        retry: t("retry"),
        loading: t("loading"),
      }}
    />
  );
}
