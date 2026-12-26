"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { PosterTile } from "@/components/catalog/poster-tile";
import { TitleGrid } from "@/components/catalog/title-grid";
import { TitleRows } from "@/components/catalog/title-rows";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { ReactNode } from "react";
import type { LibraryView } from "./library-view";

// Os títulos já carregados de uma lista e o pedido dos próximos: sozinho,
// quando o fim chega perto da tela, ou pelo botão "Carregar mais".
export function LibraryBatches<
  I extends { titleId: string; title: string; posterPath: string | null },
>({
  view,
  items,
  renderCard,
  renderRow,
  hasMore,
  loading,
  failed,
  onLoadMore,
}: {
  view: LibraryView;
  items: I[];
  renderCard: (item: I) => ReactNode;
  renderRow: (item: I) => ReactNode;
  hasMore: boolean;
  loading: boolean;
  failed: boolean;
  onLoadMore: () => void;
}) {
  const t = useTranslations("LibraryPage");
  const tt = useTranslations("Title");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = end.current;
    if (!node || loading || failed) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) onLoadMore();
      },
      { rootMargin: "800px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
    // `items.length`: depois de cada lote o observador é recriado e, se o fim
    // ainda estiver perto da tela, já pede o seguinte.
  }, [items.length, loading, failed, hasMore, onLoadMore]);

  return (
    <>
      {view === "posters" ? (
        <TitleGrid items={items}>
          {(item) => (
            <PosterTile
              href={`/titulo/${item.titleId}`}
              posterPath={item.posterPath}
              posterAlt={tt("poster", { title: item.title })}
            />
          )}
        </TitleGrid>
      ) : view === "list" ? (
        <TitleRows items={items}>{renderRow}</TitleRows>
      ) : (
        <TitleGrid items={items}>{renderCard}</TitleGrid>
      )}
      {hasMore ? (
        <div ref={end} className="flex flex-col items-center gap-2 pt-4">
          {failed ? (
            <p role="alert" className="text-sm text-destructive">
              {t("loadFailed")}
            </p>
          ) : null}
          <Button variant="outline" onClick={onLoadMore} disabled={loading}>
            {loading ? <Spinner /> : null}
            {failed ? t("retry") : t("loadMore")}
          </Button>
        </div>
      ) : null}
    </>
  );
}
