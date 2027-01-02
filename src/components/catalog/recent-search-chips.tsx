"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ScrollHintRow } from "@/components/scroll-hint-row";
import type { SearchRecentLabels } from "@/components/catalog/search-combobox";
import { useRecentSearches } from "@/components/catalog/use-recent-searches";
import {
  type RecentSearch,
  recentKey,
  recentName,
} from "@/lib/recent-searches";
import { searchHref } from "@/lib/search-url";
import { titleRefPath } from "@/lib/title-paths";

function hrefOf(item: RecentSearch): string {
  if (item.kind === "query") return searchHref({ query: item.term });
  if (item.kind === "title") return titleRefPath(item);
  return `/@${item.handle}`;
}

// Buscas recentes (#414) abaixo do campo, em pílulas, com "Limpar". No celular
// ficam numa linha que desliza até a borda da tela (`ScrollHintRow`: degradê e seta
// mostram que há mais), de `md` para cima quebram em linhas. A mesma lista do menu do campo.
// Sem nada guardado, a seção não aparece.
export function RecentSearchChips({
  signedIn,
  labels,
}: {
  signedIn: boolean;
  labels: SearchRecentLabels;
}) {
  const { recents, refresh, remember, forgetAll } = useRecentSearches({
    enabled: true,
    signedIn,
  });
  useEffect(() => {
    refresh();
  }, [refresh]);
  if (recents.length === 0) return null;

  return (
    <section
      aria-labelledby="recent-searches"
      // Só com o campo da tela vazio (a seção vem logo depois do formulário),
      // para não ficar entre o campo e o resultado.
      className="hidden flex-col gap-1 md:gap-2 [form:has(#q:placeholder-shown)~&]:flex"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="recent-searches" className="text-section-title-lg">
          {labels.heading}
        </h2>
        <button
          type="button"
          onClick={forgetAll}
          className="inline-flex min-h-control-sm items-center rounded-field text-sm font-semibold text-accent-text outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-touch"
        >
          {labels.clear}
        </button>
      </div>
      <ScrollHintRow>
        <ul className="flex w-max gap-2 py-1 md:w-auto md:flex-wrap md:py-0">
          {recents.map((item) => (
            <li key={recentKey(item)} className="min-w-0">
              <Link
                href={hrefOf(item)}
                prefetch={false}
                onClick={() => remember(item)}
                className="inline-flex h-control max-w-full items-center max-md:max-w-64 rounded-full bg-field-fill px-3.5 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-touch"
              >
                <span className="truncate">{recentName(item)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </ScrollHintRow>
    </section>
  );
}
