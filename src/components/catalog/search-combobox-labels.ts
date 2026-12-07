import { getTranslations } from "next-intl/server";
import { getQuickAddLabels } from "@/components/catalog/quick-add-labels";
import type { SearchComboboxLabels } from "@/components/catalog/search-combobox";

// Textos do campo de busca, iguais nos três lugares em que ele aparece
// (cabeçalho do desktop, tela /buscar e tela cheia aberta pela lupa); só o
// texto de apoio do campo muda.
export async function getSearchComboboxLabels(
  placeholderKey: "placeholder" | "headerPlaceholder",
): Promise<SearchComboboxLabels> {
  const t = await getTranslations("Search");
  const tm = await getTranslations("MediaType");
  return {
    placeholder: t(placeholderKey),
    clear: t("clear"),
    suggestions: t("suggestions"),
    titlesHeading: t("kindTitles"),
    seeAllShort: t("seeAllShort"),
    seeAll: t.raw("seeAll"),
    movie: tm("movie"),
    tv: tm("tv"),
    quickAdd: await getQuickAddLabels(),
  };
}
