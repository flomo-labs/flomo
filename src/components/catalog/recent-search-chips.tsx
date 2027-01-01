"use client";

import Link from "next/link";
import { useEffect } from "react";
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

// Buscas recentes (#414) abaixo dos resultados, em pílulas, com "Limpar". A
// mesma lista do menu do campo. Sem nada guardado, a seção não aparece.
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
    <section aria-labelledby="recent-searches" className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <h2 id="recent-searches" className="text-section-title-lg">
          {labels.heading}
        </h2>
        <button
          type="button"
          aria-label={labels.clearAria}
          onClick={forgetAll}
          className="inline-flex min-h-control-sm items-center rounded-field text-sm font-semibold text-accent-text outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-touch"
        >
          {labels.clear}
        </button>
      </div>
      <ul className="flex flex-wrap gap-2">
        {recents.map((item) => (
          <li key={recentKey(item)} className="min-w-0">
            <Link
              href={hrefOf(item)}
              prefetch={false}
              onClick={() => remember(item)}
              className="inline-flex h-control max-w-full items-center rounded-full bg-field-fill px-3.5 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:h-touch"
            >
              <span className="truncate">{recentName(item)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
