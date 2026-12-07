"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { SearchStateFields } from "@/components/catalog/search-state-fields";
import { parseMedia } from "@/lib/search-url";
import {
  SearchCombobox,
  type SearchComboboxLabels,
  type SearchPeopleLabels,
  type SearchRecentLabels,
} from "@/components/catalog/search-combobox";

// Campo do cabeçalho. Em /buscar vem preenchido com o termo da URL (e a
// chave refaz o campo quando a busca muda), para ser o único campo da tela.
// O termo só fica na tela de busca: a chave também leva a rota, então ao
// navegar para outra tela (ou voltar dela) o campo é refeito e fica vazio.
export function HeaderSearchField({
  ariaLabel,
  labels,
  peopleLabels,
  recentLabels,
}: {
  ariaLabel: string;
  labels: SearchComboboxLabels;
  peopleLabels?: SearchPeopleLabels;
  recentLabels?: SearchRecentLabels;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const query = pathname === "/buscar" ? (params.get("q") ?? "") : "";
  const onSearch = pathname === "/buscar";
  return (
    <>
      <SearchStateFields
        people={onSearch && params.get("tipo") === "pessoas"}
        media={onSearch ? parseMedia(params.get("midia")) : "tudo"}
      />
      <SearchCombobox
        key={`${pathname}|${query}|${onSearch ? params.get("tipo") : ""}`}
        defaultValue={query}
        withIcon
        ariaLabel={ariaLabel}
        className="h-control-lg rounded-full border-transparent! bg-surface-raised! pl-9"
        listClassName="right-0 left-auto w-[22rem]"
        labels={labels}
        peopleLabels={peopleLabels}
        recentLabels={recentLabels}
      />
    </>
  );
}
