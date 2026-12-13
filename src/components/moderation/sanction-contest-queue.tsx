"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import type { ContestDecision } from "@/contracts/moderation";
import type { OpenSanctionContest } from "@/domain/moderation/ports";
import { ContestReviewDialog } from "./contest-review-dialog";
import {
  fill,
  formatDate,
  type SanctionContestLabels,
  type SanctionLabels,
} from "./labels";
import { QueueDetailDialog } from "./queue-detail-dialog";

// Fila de contestações de sanção (#801) em tabela (#852), as mais antigas
// primeiro: sanção, data e status; a mensagem e as decisões abrem em diálogo.
// Quem aplicou a sanção vê a contestação, mas outra pessoa decide; banimento
// só quem administra decide (o banco confere).
export function SanctionContestQueue({
  contests,
  currentUserId,
  labels,
  kinds,
}: {
  contests: OpenSanctionContest[];
  currentUserId: string;
  labels: SanctionContestLabels;
  kinds: SanctionLabels["kinds"];
}) {
  const [detailId, setDetailId] = useState<string | null>(null);
  const [active, setActive] = useState<{
    contestId: string;
    decision: ContestDecision;
  } | null>(null);

  const kindOf = (c: OpenSanctionContest) => kinds[c.kind];
  const statusOf = (c: OpenSanctionContest) =>
    c.actorId === currentUserId ? labels.statusOwn : labels.statusOpen;

  const columns: DataTableColumn<OpenSanctionContest>[] = [
    {
      id: "kind",
      header: labels.kindColumn,
      primary: true,
      sortValue: kindOf,
      cell: kindOf,
    },
    {
      id: "date",
      header: labels.dateColumn,
      sortValue: (c) => c.createdAt.getTime(),
      cell: (c) => formatDate(c.createdAt),
    },
    {
      id: "status",
      header: labels.statusColumn,
      sortValue: statusOf,
      cell: (c) => <Badge variant="outline">{statusOf(c)}</Badge>,
    },
  ];

  const detail = contests.find((c) => c.id === detailId) ?? null;

  return (
    <>
      <DataTable
        columns={columns}
        rows={contests}
        getRowKey={(c) => c.id}
        caption={labels.sectionTitle}
        actionsHeader={labels.viewDetails}
        mobileActionsInTitle
        collapsibleDetails={{
          show: (c) => fill(labels.showDetails, { name: kindOf(c) }),
          hide: (c) => fill(labels.hideDetails, { name: kindOf(c) }),
        }}
        empty={labels.empty}
        onRowClick={(c) => setDetailId(c.id)}
        rowLabel={(c) => fill(labels.openAria, { name: kindOf(c) })}
        actions={(c) => (
          <Button
            size="sm"
            variant="outline"
            aria-label={fill(labels.openAria, { name: kindOf(c) })}
            onClick={() => setDetailId(c.id)}
          >
            {labels.viewDetails}
          </Button>
        )}
      />
      <QueueDetailDialog
        open={detail !== null}
        onClose={() => setDetailId(null)}
        title={labels.detailTitle}
        description={
          detail
            ? fill(labels.contestedAt, { date: formatDate(detail.createdAt) })
            : undefined
        }
        closeLabel={labels.close}
        actions={
          detail && detail.actorId !== currentUserId ? (
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  setDetailId(null);
                  setActive({ contestId: detail.id, decision: "uphold" });
                }}
              >
                {labels.uphold}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setDetailId(null);
                  setActive({ contestId: detail.id, decision: "reverse" });
                }}
              >
                {labels.reverse}
              </Button>
            </>
          ) : null
        }
      >
        {detail ? (
          <>
            <p className="break-words">
              {fill(labels.actionLine, {
                kind: kinds[detail.kind],
                date: formatDate(detail.actionAt),
                reason: detail.actionReason,
              })}
            </p>
            <p className="break-words">
              {fill(labels.messageLine, { message: detail.message })}
            </p>
            {detail.actorId === currentUserId ? (
              <p className="text-muted-foreground">{labels.ownAction}</p>
            ) : null}
          </>
        ) : null}
      </QueueDetailDialog>
      <ContestReviewDialog
        key={active?.contestId ?? "none"}
        contestId={active?.contestId ?? ""}
        decision={active?.decision ?? null}
        onClose={() => setActive(null)}
        labels={labels}
      />
    </>
  );
}
