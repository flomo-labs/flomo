import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/app/_auth/session";
import { getSearchComboboxLabels } from "@/components/catalog/search-combobox-labels";
import { getSearchPeopleLabels } from "@/components/catalog/search-people-labels";
import { getSearchRecentLabels } from "@/components/catalog/search-recent-labels";
import { MobileSearchTrigger } from "./mobile-search-trigger";

// Lupa do cabeçalho do celular (#601): abre a busca em tela cheia em qualquer
// tela, logado ou não. No desktop o campo do cabeçalho faz esse papel.
export async function MobileSearch() {
  const t = await getTranslations("Search");
  // A seção Usuários só existe para quem entrou na conta.
  const signedIn = Boolean(await getCurrentUser());
  return (
    <MobileSearchTrigger
      openLabel={t("open")}
      closeLabel={t("closeSearch")}
      labels={await getSearchComboboxLabels("placeholder")}
      peopleLabels={signedIn ? await getSearchPeopleLabels() : undefined}
      recentLabels={await getSearchRecentLabels()}
    />
  );
}
