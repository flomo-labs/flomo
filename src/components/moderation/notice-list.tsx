"use client";

import { useEffect, useState } from "react";
import { markModerationNoticesSeen } from "@/app/_moderation/actions";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ModerationNotice } from "@/domain/moderation/ports";
import { ContestDialog } from "./contest-dialog";
import { fill, formatDate, type NoticeLabels } from "./labels";

// Avisos da moderação para quem foi moderado (#799): a ação, o motivo, o
// próprio comentário e, enquanto não há contestação, o botão Contestar. Abrir
// a tela apaga o ponto do menu.
export function NoticeList({
  notices,
  labels,
  hasUnseen,
}: {
  notices: ModerationNotice[];
  labels: NoticeLabels;
  hasUnseen: boolean;
}) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    if (hasUnseen) void markModerationNoticesSeen().catch(() => {});
  }, [hasUnseen]);

  if (notices.length === 0) {
    return <p className="text-sm text-muted-foreground">{labels.empty}</p>;
  }
  return (
    <>
      <SettingsRows>
        {notices.map((notice) => {
          const { contest } = notice;
          return (
            <SettingsRow key={notice.actionId} className="items-start">
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="font-medium">{labels.actions[notice.action]}</p>
                <p className="text-sm text-muted-foreground">
                  {fill(labels.when, { date: formatDate(notice.createdAt) })}
                </p>
                <p className="text-sm break-words">
                  {fill(labels.reasonLine, { reason: notice.reason })}
                </p>
                {notice.removed ? (
                  // A foto apagada não tem o que mostrar.
                  notice.removed.field !== "avatar" && (
                    <p className="text-sm break-words">
                      {fill(labels.removedLine, {
                        value: notice.removed.value,
                      })}
                    </p>
                  )
                ) : notice.comment ? (
                  <blockquote className="flex flex-col gap-1 rounded-field bg-field-fill p-3 text-sm">
                    <span className="text-xs text-muted-foreground">
                      {labels.commentLabel}
                    </span>
                    <span className="break-words whitespace-pre-wrap">
                      {notice.comment.body}
                    </span>
                  </blockquote>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {labels.commentGone}
                  </p>
                )}
                {contest ? (
                  <div className="flex flex-col gap-1 text-sm">
                    <Badge
                      variant={
                        contest.status === "open" ? "secondary" : "outline"
                      }
                      className="w-fit"
                    >
                      {labels.status[contest.status]}
                    </Badge>
                    <p className="break-words text-muted-foreground">
                      {fill(labels.yourMessage, { message: contest.message })}
                    </p>
                    {contest.reviewReason ? (
                      <p className="break-words">
                        {fill(labels.reviewLine, {
                          reason: contest.reviewReason,
                        })}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div>
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={fill(labels.contestAria, {
                        action: labels.actions[notice.action],
                      })}
                      onClick={() => setActive(notice.actionId)}
                    >
                      {labels.contest}
                    </Button>
                  </div>
                )}
              </div>
            </SettingsRow>
          );
        })}
      </SettingsRows>
      <ContestDialog
        key={active ?? "none"}
        actionId={active}
        onClose={() => setActive(null)}
        labels={labels}
      />
    </>
  );
}
