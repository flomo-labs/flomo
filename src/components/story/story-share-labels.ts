import { getTranslations } from "next-intl/server";
import type { StoryShareLabels } from "./story-share-dialog";

export async function getStoryShareLabels(): Promise<StoryShareLabels> {
  const t = await getTranslations("Story");
  return {
    title: t("title"),
    model: t("model"),
    holofote: t("holofote"),
    telaCheia: t("telaCheia"),
    showRating: t("showRating"),
    showDate: t("showDate"),
    preview: t("preview"),
    loading: t("loading"),
    share: t("share"),
    download: t("download"),
    retry: t("retry"),
    failed: t("failed"),
    shareFailed: t("shareFailed"),
  };
}
