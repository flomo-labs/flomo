"use client";

import { useState, useTransition } from "react";
import { loadMoreUnseen } from "@/app/_catalog/discover-unseen-actions";
import { PosterCard } from "@/components/catalog/poster-card";
import { POSTER_GRID_CLASS } from "@/components/catalog/poster-grid";
import { Button } from "@/components/ui/button";
import { titleRefPath } from "@/lib/title-paths";
import type { SearchItem } from "@/domain/catalog/types";
import { DISCOVER_UNSEEN_MIN_ITEMS } from "@/domain/library/discover-unseen";

export type DiscoverUnseenLabels = {
  // "Pôster de {title}".
  poster: string;
  note: string;
  loadMore: string;
  loading: string;
  loadFailed: string;
};

const keyOf = (item: SearchItem) =>
  `${item.ref.mediaType}-${item.ref.externalId}`;

// Grade do Descobrir com "Ocultar o que já vi" (#418). Sem números de página:
// cada trecho pode consumir várias páginas do catálogo, então "Mostrar mais"
// continua de onde o servidor parou (`nextPage`), sem repetir títulos.
export function DiscoverUnseenGrid({
  input,
  initialItems,
  initialNextPage,
  initialCut,
  labels,
}: {
  // Filtros da consulta; a página vem do trecho anterior.
  input: Record<string, unknown>;
  initialItems: SearchItem[];
  initialNextPage: number | null;
  initialCut: boolean;
  labels: DiscoverUnseenLabels;
}) {
  const [items, setItems] = useState(initialItems);
  const [nextPage, setNextPage] = useState(initialNextPage);
  // O último trecho veio menor que o normal por causa do corte.
  const [short, setShort] = useState(
    initialCut && initialItems.length < DISCOVER_UNSEEN_MIN_ITEMS,
  );
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  function loadMore() {
    if (nextPage === null) return;
    setFailed(false);
    startTransition(async () => {
      const result = await loadMoreUnseen({ ...input, page: nextPage }).catch(
        () => null,
      );
      if (!result) {
        setFailed(true);
        return;
      }
      setItems((previous) => {
        const listed = new Set(previous.map(keyOf));
        return [
          ...previous,
          ...result.items.filter((item) => !listed.has(keyOf(item))),
        ];
      });
      setNextPage(result.nextPage);
      setShort(result.cut && result.items.length < DISCOVER_UNSEEN_MIN_ITEMS);
    });
  }

  return (
    <>
      <ul className={POSTER_GRID_CLASS}>
        {items.map((item) => (
          <li key={keyOf(item)}>
            <PosterCard
              href={titleRefPath(item.ref)}
              posterPath={item.posterPath}
              posterAlt={labels.poster.replace("{title}", item.title)}
              title={item.title}
              year={item.releaseDate?.slice(0, 4)}
            />
          </li>
        ))}
      </ul>
      {short ? (
        <p role="status" className="text-xs text-muted-foreground">
          {labels.note}
        </p>
      ) : null}
      {failed ? (
        <p role="alert" className="text-center text-sm text-destructive">
          {labels.loadFailed}
        </p>
      ) : null}
      {nextPage !== null ? (
        <Button
          variant="outline"
          className="self-center"
          disabled={pending}
          onClick={loadMore}
        >
          {pending ? labels.loading : labels.loadMore}
        </Button>
      ) : null}
    </>
  );
}
