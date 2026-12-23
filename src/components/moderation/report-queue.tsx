"use client";

import { useState } from "react";
import { PersonIdentity } from "@/components/early-access/person-identity";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import type { ProfileField } from "@/contracts/moderation";
import type { QueuedReport } from "@/domain/moderation/ports";
import {
  actionsFor,
  clearableFields,
  fill,
  formatDate,
  type QueueAction,
  type QueueLabels,
  type SanctionLabels,
} from "./labels";
import { ModerationActionDialog } from "./moderation-action-dialog";
import { QueueDetailDialog } from "./queue-detail-dialog";
import { ReportedProfile } from "./reported-profile";
import { SanctionDialog } from "./sanction-dialog";

// Fila de denúncias abertas (#798) em tabela (#852): alvo, tipo, motivo, data
// e status. O detalhe (detalhes da pessoa, comentário citado e as ações que o
// alvo aceita) abre em diálogo ao tocar na linha. A ação abre o diálogo com o
// motivo obrigatório.
export function ReportQueue({
  reports,
  labels,
  sanctionLabels,
  canSanction,
  canBan,
}: {
  reports: QueuedReport[];
  labels: QueueLabels;
  sanctionLabels: SanctionLabels;
  // Permissão `sanctions` (#801): mostra o botão Sanção. `canBan`: é admin.
  canSanction: boolean;
  canBan: boolean;
}) {
  const [detailId, setDetailId] = useState<string | null>(null);
  const [sanction, setSanction] = useState<{
    userId: string;
    name: string;
    reportId: string;
  } | null>(null);
  const [active, setActive] = useState<{
    reportId: string;
    action: QueueAction;
    fields: ProfileField[];
  } | null>(null);

  const nameOf = (r: QueuedReport) =>
    r.targetProfile?.displayName ?? r.targetProfile?.handle ?? labels.noHandle;
  const kindOf = (r: QueuedReport) =>
    r.targetType === "comment" ? labels.commentKind : labels.profileKind;
  const statusOf = (r: QueuedReport) => {
    const status = r.comment?.moderationStatus;
    if (status === "hidden") return labels.hiddenBadge;
    if (status === "removed") return labels.removedBadge;
    if (r.comment?.containsSpoilers) return labels.spoilerBadge;
    return labels.statusOpen;
  };

  const columns: DataTableColumn<QueuedReport>[] = [
    {
      id: "target",
      header: labels.targetColumn,
      primary: true,
      sortValue: nameOf,
      cell: (r) => (
        <PersonIdentity
          profile={r.targetProfile}
          fallbackName={labels.noHandle}
        />
      ),
    },
    {
      id: "type",
      header: labels.typeColumn,
      sortValue: kindOf,
      cell: kindOf,
    },
    {
      id: "reason",
      header: labels.reasonColumn,
      sortValue: (r) => labels.reasons[r.reason],
      cell: (r) => labels.reasons[r.reason],
    },
    {
      id: "date",
      header: labels.dateColumn,
      sortValue: (r) => r.createdAt.getTime(),
      cell: (r) => formatDate(r.createdAt),
    },
    {
      id: "status",
      header: labels.statusColumn,
      sortValue: statusOf,
      cell: (r) => <Badge variant="outline">{statusOf(r)}</Badge>,
    },
  ];

  const detail = reports.find((r) => r.id === detailId) ?? null;
  const detailName = detail ? nameOf(detail) : "";

  return (
    <>
      <DataTable
        columns={columns}
        rows={reports}
        getRowKey={(r) => r.id}
        caption={labels.sectionTitle}
        actionsHeader={labels.viewDetails}
        mobileActionsInTitle
        collapsibleDetails={{
          show: (r) => fill(labels.showDetails, { name: nameOf(r) }),
          hide: (r) => fill(labels.hideDetails, { name: nameOf(r) }),
        }}
        empty={labels.empty}
        onRowClick={(r) => setDetailId(r.id)}
        rowLabel={(r) => fill(labels.openAria, { name: nameOf(r) })}
        actions={(r) => (
          <Button
            size="sm"
            variant="outline"
            aria-label={fill(labels.openAria, { name: nameOf(r) })}
            onClick={() => setDetailId(r.id)}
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
            ? `${detailName} · ${kindOf(detail)} · ${fill(labels.reportedAt, {
                date: formatDate(detail.createdAt),
              })}`
            : undefined
        }
        closeLabel={labels.close}
        actions={
          detail ? (
            <>
              {actionsFor(detail).map((action) => (
                <Button
                  key={action}
                  variant={
                    action === "remove" || action === "clear_profile"
                      ? "destructive"
                      : action === "dismiss"
                        ? "outline"
                        : "secondary"
                  }
                  aria-label={fill(labels.actionAria, {
                    action: labels.actions[action],
                    name: detailName,
                  })}
                  onClick={() => {
                    setDetailId(null);
                    setActive({
                      reportId: detail.id,
                      action,
                      fields: clearableFields(detail),
                    });
                  }}
                >
                  {labels.actions[action]}
                </Button>
              ))}
              {canSanction ? (
                <Button
                  variant="destructive"
                  aria-label={fill(sanctionLabels.buttonAria, {
                    name: detailName,
                  })}
                  onClick={() => {
                    setDetailId(null);
                    setSanction({
                      userId: detail.targetUserId,
                      name: detailName,
                      reportId: detail.id,
                    });
                  }}
                >
                  {sanctionLabels.button}
                </Button>
              ) : null}
            </>
          ) : null
        }
      >
        {detail ? (
          <>
            <p>
              {fill(labels.reportedBy, {
                reason: labels.reasons[detail.reason],
              })}
            </p>
            {detail.details ? (
              <p className="break-words text-muted-foreground">
                {fill(labels.details, { details: detail.details })}
              </p>
            ) : null}
            {detail.targetType === "profile" ? (
              <>
                <ReportedProfile report={detail} labels={labels} />
                <p className="text-muted-foreground">{labels.profileNote}</p>
              </>
            ) : detail.comment ? (
              <blockquote className="flex flex-col gap-2 rounded-field bg-field-fill p-3">
                <span className="flex flex-wrap gap-1">
                  {detail.comment.containsSpoilers ? (
                    <Badge variant="secondary">{labels.spoilerBadge}</Badge>
                  ) : null}
                  {detail.comment.moderationStatus === "hidden" ? (
                    <Badge variant="outline">{labels.hiddenBadge}</Badge>
                  ) : null}
                  {detail.comment.moderationStatus === "removed" ? (
                    <Badge variant="destructive">{labels.removedBadge}</Badge>
                  ) : null}
                </span>
                <span className="break-words whitespace-pre-wrap">
                  {detail.comment.body}
                </span>
              </blockquote>
            ) : (
              <p className="text-muted-foreground">{labels.commentGone}</p>
            )}
          </>
        ) : null}
      </QueueDetailDialog>
      <ModerationActionDialog
        key={active?.reportId ?? "none"}
        reportId={active?.reportId ?? ""}
        action={active?.action ?? null}
        fields={active?.fields}
        onClose={() => setActive(null)}
        labels={labels}
      />
      <SanctionDialog
        key={sanction?.reportId ?? "none-sanction"}
        target={sanction}
        canBan={canBan}
        onClose={() => setSanction(null)}
        labels={sanctionLabels}
      />
    </>
  );
}
