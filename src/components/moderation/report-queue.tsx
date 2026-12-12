"use client";

import { useState } from "react";
import { PersonIdentity } from "@/components/early-access/person-identity";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ModerationAction } from "@/contracts/moderation";
import type { QueuedReport } from "@/domain/moderation/ports";
import {
  actionsFor,
  fill,
  formatDate,
  type QueueLabels,
  type SanctionLabels,
} from "./labels";
import { ModerationActionDialog } from "./moderation-action-dialog";
import { SanctionDialog } from "./sanction-dialog";

// Fila de denúncias abertas (#798): cada linha mostra quem foi denunciado, o
// motivo, o comentário e as ações que o alvo aceita. A ação abre o diálogo
// com o motivo obrigatório.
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
  const [sanction, setSanction] = useState<{
    userId: string;
    name: string;
    reportId: string;
  } | null>(null);
  const [active, setActive] = useState<{
    reportId: string;
    action: ModerationAction;
  } | null>(null);

  if (reports.length === 0) {
    return <p className="text-sm text-muted-foreground">{labels.empty}</p>;
  }
  return (
    <>
      <SettingsRows>
        {reports.map((report) => {
          const name =
            report.targetProfile?.displayName ??
            report.targetProfile?.handle ??
            labels.noHandle;
          const { comment } = report;
          return (
            <SettingsRow key={report.id} className="items-start">
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <PersonIdentity
                  profile={report.targetProfile}
                  fallbackName={labels.noHandle}
                >
                  <span className="text-sm text-muted-foreground">
                    {report.targetType === "comment"
                      ? labels.commentKind
                      : labels.profileKind}
                    {" · "}
                    {fill(labels.reportedAt, {
                      date: formatDate(report.createdAt),
                    })}
                  </span>
                </PersonIdentity>
                <p className="text-sm">
                  {fill(labels.reportedBy, {
                    reason: labels.reasons[report.reason],
                  })}
                </p>
                {report.details ? (
                  <p className="text-sm break-words text-muted-foreground">
                    {fill(labels.details, { details: report.details })}
                  </p>
                ) : null}
                {report.targetType === "profile" ? (
                  <p className="text-sm text-muted-foreground">
                    {labels.profileNote}
                  </p>
                ) : comment ? (
                  <blockquote className="flex flex-col gap-2 rounded-field bg-field-fill p-3 text-sm">
                    <span className="flex flex-wrap gap-1">
                      {comment.containsSpoilers ? (
                        <Badge variant="secondary">{labels.spoilerBadge}</Badge>
                      ) : null}
                      {comment.moderationStatus === "hidden" ? (
                        <Badge variant="outline">{labels.hiddenBadge}</Badge>
                      ) : null}
                      {comment.moderationStatus === "removed" ? (
                        <Badge variant="destructive">
                          {labels.removedBadge}
                        </Badge>
                      ) : null}
                    </span>
                    <span className="break-words whitespace-pre-wrap">
                      {comment.body}
                    </span>
                  </blockquote>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {labels.commentGone}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {actionsFor({
                    targetType: report.targetType,
                    hasComment: comment !== null,
                  }).map((action) => (
                    <Button
                      key={action}
                      size="sm"
                      variant={
                        action === "remove"
                          ? "destructive"
                          : action === "dismiss"
                            ? "outline"
                            : "secondary"
                      }
                      aria-label={fill(labels.actionAria, {
                        action: labels.actions[action],
                        name,
                      })}
                      onClick={() => setActive({ reportId: report.id, action })}
                    >
                      {labels.actions[action]}
                    </Button>
                  ))}
                  {canSanction ? (
                    <Button
                      size="sm"
                      variant="destructive"
                      aria-label={fill(sanctionLabels.buttonAria, { name })}
                      onClick={() =>
                        setSanction({
                          userId: report.targetUserId,
                          name,
                          reportId: report.id,
                        })
                      }
                    >
                      {sanctionLabels.button}
                    </Button>
                  ) : null}
                </div>
              </div>
            </SettingsRow>
          );
        })}
      </SettingsRows>
      <ModerationActionDialog
        key={active?.reportId ?? "none"}
        reportId={active?.reportId ?? ""}
        action={active?.action ?? null}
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
