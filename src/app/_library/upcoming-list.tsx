"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { PosterRow } from "@/components/catalog/poster-row";
import { PositionTag } from "@/components/catalog/position-tag";
import { EmptyState } from "@/components/empty-state";
import { EmptyTv } from "@/components/illustrations/empty-tv";
import { SectionHeader } from "@/components/section-header";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { UpcomingGroup } from "@/domain/library/upcoming";
import { loadUpcoming, type UpcomingResult } from "./upcoming-actions";

export type UpcomingLabels = {
  groups: Record<UpcomingGroup, string>;
  emptyTitle: string;
  empty: string;
  discover: string;
  failed: string;
  retry: string;
  seeMore: string;
};

const GROUPS: readonly UpcomingGroup[] = ["today", "tomorrow", "week", "later"];

// Aba "Em breve" (#741): os lançamentos da biblioteca agrupados por data. A
// primeira página é pedida quando a aba abre, sem custo para quem fica na fila.
export function UpcomingList({ labels }: { labels: UpcomingLabels }) {
  const [data, setData] = useState<UpcomingResult | null>(null);
  const [pending, setPending] = useState(true);
  const [failed, setFailed] = useState(false);

  const receive = useCallback((page: UpcomingResult | null) => {
    setPending(false);
    setFailed(page === null);
    if (!page) return;
    setData((current) => ({
      rows: [...(current?.rows ?? []), ...page.rows],
      nextCursor: page.nextCursor,
    }));
  }, []);

  useEffect(() => {
    let active = true;
    loadUpcoming()
      .catch(() => null)
      .then((page) => {
        if (active) receive(page);
      });
    return () => {
      active = false;
    };
  }, [receive]);

  function load() {
    setPending(true);
    setFailed(false);
    loadUpcoming(data?.nextCursor ?? null)
      .catch(() => null)
      .then(receive);
  }

  if (data && data.rows.length === 0) {
    return (
      <EmptyState
        icon={<EmptyTv className="size-28" />}
        title={labels.emptyTitle}
        description={labels.empty}
        action={
          <Button render={<Link href="/descobrir" />} nativeButton={false}>
            {labels.discover}
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {GROUPS.map((group) => {
        const rows = data?.rows.filter((row) => row.group === group) ?? [];
        if (rows.length === 0) return null;
        return (
          <section key={group} className="flex flex-col gap-3">
            <SectionHeader title={labels.groups[group]} />
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
              {rows.map((row) => (
                <li key={row.titleId} className="min-w-0">
                  <PosterRow
                    href={`/titulo/${row.titleId}`}
                    posterPath={row.posterPath}
                    posterAlt={row.posterAlt}
                    size="sm"
                    centered
                  >
                    <span className="truncate font-semibold">{row.title}</span>
                    <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                      <PositionTag>{row.tag}</PositionTag>
                      {row.episodeName ? (
                        <span className="truncate">{row.episodeName}</span>
                      ) : null}
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {row.dateLabel}
                    </span>
                  </PosterRow>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {pending ? (
        <Spinner className="mx-auto size-6" />
      ) : failed ? (
        <div className="flex flex-col items-center gap-2">
          <p role="alert" className="text-sm text-destructive">
            {labels.failed}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={load}>
            {labels.retry}
          </Button>
        </div>
      ) : data?.nextCursor ? (
        <Button type="button" className="self-center px-5" onClick={load}>
          {labels.seeMore}
        </Button>
      ) : null}
    </div>
  );
}
