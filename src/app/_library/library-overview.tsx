"use client";

import { useTranslations } from "next-intl";
import { TitleGrid } from "@/components/catalog/title-grid";
import { SectionHeader } from "@/components/section-header";
import { SectionTitleLink } from "@/components/section-title-link";
import type { LibraryOverviewGroup } from "@/domain/library/browse-library";
import { LibraryCard } from "./library-card";
import { libraryHref, type LibraryType } from "./library-view";

// Visão geral ("Por situação"): até 12 títulos por situação (6 no celular) com
// o total. O título da situação abre todos, em grade.
export function LibraryOverview({
  groups,
  type,
}: {
  groups: LibraryOverviewGroup[];
  type: LibraryType;
}) {
  const t = useTranslations("LibraryPage");
  return (
    <div className="flex flex-col gap-8">
      {(["tv", "movie"] as const).map((kind) => {
        const own = groups.filter((g) => g.mediaType === kind);
        if (own.length === 0) return null;
        // Nas telas de um tipo só, o título da página já diz qual é.
        const title =
          type === "all" ? t(kind === "tv" ? "series" : "movies") : undefined;
        return (
          <section
            key={kind}
            aria-labelledby={title ? `library-${kind}` : undefined}
            className="flex flex-col gap-4"
          >
            {title ? (
              <SectionHeader
                id={`library-${kind}`}
                title={title}
                href={libraryHref({ type: kind, view: "grouped" })}
                linkLabel={t("seeAllIn", { section: title })}
              />
            ) : null}
            {own.map(({ status, total, items }) => {
              const name = t(
                `group.${status === "watched" && kind === "movie" ? "watchedMovie" : status}`,
              );
              return (
                <div key={status} className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold text-muted-foreground">
                    <SectionTitleLink
                      href={libraryHref({
                        type: kind,
                        view: "grouped",
                        status,
                      })}
                      ariaLabel={t("seeGroup", { section: name, total })}
                    >
                      {name} ({total})
                    </SectionTitleLink>
                  </h3>
                  <TitleGrid
                    items={items}
                    className="max-sm:[&>li:nth-child(n+7)]:hidden"
                  >
                    {(item) => <LibraryCard item={item} />}
                  </TitleGrid>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
