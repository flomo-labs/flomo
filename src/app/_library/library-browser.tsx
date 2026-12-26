"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/empty-state";
import { EmptyTv } from "@/components/illustrations/empty-tv";
import { Button } from "@/components/ui/button";
import type { LibraryItem } from "@/domain/library/ports";
import { loadLibraryContent } from "./browse-actions";
import { LibraryCard } from "./library-card";
import { LibraryRow } from "./library-row";
import { LibraryScreen } from "./library-screen";
import {
  LIBRARY_VIEWS,
  libraryHref,
  parseLibraryFilters,
  parseLibraryType,
} from "./library-view";
import type { InitialLibraryContent } from "./use-library-content";

// A própria Biblioteca: o tipo vem da rota e o resto, da busca da URL.
export function LibraryBrowser({
  initial,
  importAction,
}: {
  initial: InitialLibraryContent<LibraryItem>;
  // Convite de importação da Biblioteca toda vazia, quando há.
  importAction?: ReactNode;
}) {
  const t = useTranslations("LibraryPage");
  const pathname = usePathname();
  const params = useSearchParams();
  const filters = parseLibraryFilters(parseLibraryType(pathname), {
    visao: params.get("visao"),
    situacao: params.get("situacao"),
  });

  return (
    <LibraryScreen<LibraryItem>
      filters={filters}
      initial={initial}
      href={libraryHref}
      load={loadLibraryContent}
      title={t("title")}
      views={LIBRARY_VIEWS}
      ownsHref={(href) => href.startsWith("/biblioteca")}
      renderCard={(item, view) => (
        <LibraryCard
          item={item}
          showStatus={view === "hidden"}
          showSeen={view === "hidden"}
        />
      )}
      renderRow={(item) => <LibraryRow item={item} />}
      renderEmpty={({ type, view }) =>
        view === "hidden" ? (
          <EmptyState title={t("emptyHidden")} />
        ) : (
          <EmptyState
            title={t("emptyAllTitle")}
            description={t("emptyAll")}
            icon={<EmptyTv className="size-28" />}
            action={
              <Button render={<Link href="/descobrir" />} nativeButton={false}>
                {t("search")}
              </Button>
            }
            // Só a Biblioteca toda vazia oferece trazer o histórico de outro
            // serviço.
            secondaryAction={type === "all" ? importAction : undefined}
          />
        )
      }
    />
  );
}
