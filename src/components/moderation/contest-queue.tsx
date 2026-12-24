"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import type { ContestDecision } from "@/contracts/moderation";
import type { OpenContest } from "@/domain/moderation/ports";
import { ContestReviewDialog } from "./contest-review-dialog";
import { fill, formatDate, type ContestLabels } from "./labels";
import { QueueDetailDialog } from "./queue-detail-dialog";

// Fila de contestações abertas (#799) em tabela (#852), as mais antigas
// primeiro: ação contestada, data e status. A mensagem da pessoa, o comentário
// e as decisões abrem em diálogo. Quem agiu na ação original vê a
// contestação, mas outra pessoa decide.
export function ContestQueue({
  contests,
  currentUserId,
  labels,
}: {
  contests: OpenContest[];
  currentUserId: string;
  labels: ContestLabels;
}) {
  const [detailId, setDetailId] = useState<string | null>(null);
  const [active, setActive] = useState<{
    contestId: string;
    decision: ContestDecision;
  } | null>(null);

  const actionOf = (c: OpenContest) => labels.actions[c.action];
  const statusOf = (c: OpenContest) =>
    c.actorId === currentUserId ? labels.statusOwn : labels.statusOpen;

  const columns: DataTableColumn<OpenContest>[] = [
    {
      id: "action",
      header: labels.actionColumn,
      primary: true,
      sortValue: actionOf,
      cell: actionOf,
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
          show: (c) => fill(labels.showDetails, { name: actionOf(c) }),
          hide: (c) => fill(labels.hideDetails, { name: actionOf(c) }),
        }}
        empty={labels.empty}
        onRowClick={(c) => setDetailId(c.id)}
        rowLabel={(c) => fill(labels.openAria, { name: actionOf(c) })}
        actions={(c) => (
          <Button
            size="sm"
            variant="outline"
            aria-label={fill(labels.openAria, { name: actionOf(c) })}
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
                action: labels.actions[detail.action],
                date: formatDate(detail.actionAt),
                reason: detail.actionReason,
              })}
            </p>
            {detail.removed ? (
              detail.removed.field !== "avatar" && (
                <p className="break-words">
                  {fill(labels.removedLine, { value: detail.removed.value })}
                </p>
              )
            ) : detail.comment ? (
              <blockquote className="rounded-field bg-field-fill p-3 break-words whitespace-pre-wrap">
                {detail.comment.body}
              </blockquote>
            ) : (
              <p className="text-muted-foreground">{labels.commentGone}</p>
            )}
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
