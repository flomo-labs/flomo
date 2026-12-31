import { getTranslations } from "next-intl/server";
import { DiscoverCustomize } from "@/components/catalog/discover-customize";
import type { DiscoverListId } from "@/contracts/discover-preferences";
import { getDiscoverView } from "./discover-view";

// Botão "Personalizar" do Descobrir já com os textos e a preferência. Não
// aparece para visitante.
export async function DiscoverCustomizeAction() {
  const { preferences, customizable } = await getDiscoverView();
  if (!customizable) return null;
  const t = await getTranslations("Discover");
  const friends = await getTranslations("FriendShelves");
  const names: Record<DiscoverListId, string> = {
    trending: t("shelf.trending"),
    friends_watched: friends("watched"),
    now_playing: t("shelf.now_playing"),
    friends_trending: friends("trending"),
    friends_rated: friends("rated"),
    because_you_watched: t("customize.becauseYouWatched"),
    also_watched: t("customize.alsoWatched"),
    popular: t("shelf.popular"),
  };
  return (
    <DiscoverCustomize
      preferences={preferences}
      available={customizable}
      names={names}
      labels={{
        open: t("customize.open"),
        title: t("customize.title"),
        description: t("customize.description"),
        close: t("customize.close"),
        cancel: t("customize.cancel"),
        done: t("customize.done"),
        restore: t("customize.restore"),
        failed: t("customize.failed"),
        list: {
          show: t.raw("customize.show") as string,
          up: t.raw("customize.up") as string,
          down: t.raw("customize.down") as string,
          position: t.raw("customize.position") as string,
        },
      }}
    />
  );
}
