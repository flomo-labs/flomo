import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/app/_auth/session";
import { getSearchComboboxLabels } from "@/components/catalog/search-combobox-labels";
import { getSearchPeopleLabels } from "@/components/catalog/search-people-labels";
import { getSearchRecentLabels } from "@/components/catalog/search-recent-labels";
import { HeaderSearchField } from "./header-search-field";

// Campo do cabeçalho do desktop: sugestões enquanto digita e, ao enviar,
// /buscar (funciona sem JavaScript). No celular a busca fica na própria tela.
export async function HeaderSearch() {
  const t = await getTranslations();
  // A seção Usuários só existe para quem entrou na conta.
  const signedIn = Boolean(await getCurrentUser());
  return (
    <form
      action="/buscar"
      role="search"
      className="relative hidden w-48 md:flex lg:w-52 [body:has([data-search-page])_&]:invisible"
    >
      <HeaderSearchField
        ariaLabel={t("Search.headerLabel")}
        peopleLabels={signedIn ? await getSearchPeopleLabels() : undefined}
        recentLabels={await getSearchRecentLabels()}
        labels={await getSearchComboboxLabels("headerPlaceholder")}
      />
    </form>
  );
}
