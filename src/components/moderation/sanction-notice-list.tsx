"use client";

import { useEffect, useState } from "react";
import { markModerationNoticesSeen } from "@/app/_moderation/actions";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SanctionNotice } from "@/domain/moderation/ports";
import { ContestDialog } from "./contest-dialog";
import {
  daysText,
  fill,
  formatDate,
  type NoticeLabels,
  type SanctionNoticeLabels,
} from "./labels";

// Sanções da própria conta (#801): tipo, prazo, motivo e a contestação. Usa o
// mesmo diálogo e os mesmos textos de contestação dos avisos de conteúdo.
export function SanctionNoticeList({
  notices,
  labels,
  contestLabels,
  daysLabels,
  hasUnseen,
}: {
  notices: SanctionNotice[];
  labels: SanctionNoticeLabels;
  contestLabels: NoticeLabels;
  daysLabels: { daysOne: string; daysOther: string };
  // Quem já abre a lista de avisos de conteúdo apaga o ponto; aqui só quando
  // há sanção e nenhum aviso de conteúdo fez isso.
  hasUnseen: boolean;
}) {
  const [active, setActive] = useState<string | null>(null);
  // Hora da abertura da tela: só decide "vale até" ou "encerrado".
  const [now] = useState(() => Date.now());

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
          const title = fill(labels.kinds[notice.kind], {
            days: daysText(daysLabels, notice.days ?? 0),
          });
          return (
            <SettingsRow key={notice.actionId} className="items-start">
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="font-medium">{title}</p>
                <p className="text-sm text-muted-foreground">
                  {fill(contestLabels.when, {
                    date: formatDate(notice.createdAt),
                  })}
                  {" · "}
                  {notice.liftedAt
                    ? fill(labels.lifted, { date: formatDate(notice.liftedAt) })
                    : notice.endsAt
                      ? notice.endsAt.getTime() > now
                        ? fill(labels.activeUntil, {
                            date: formatDate(notice.endsAt),
                          })
                        : labels.expired
                      : labels.permanent}
                </p>
                <p className="text-sm break-words">
                  {fill(contestLabels.reasonLine, { reason: notice.reason })}
                </p>
                {contest ? (
                  <div className="flex flex-col gap-1 text-sm">
                    <Badge
                      variant={
                        contest.status === "open" ? "secondary" : "outline"
                      }
                      className="w-fit"
                    >
                      {contestLabels.status[contest.status]}
                    </Badge>
                    <p className="break-words text-muted-foreground">
                      {fill(contestLabels.yourMessage, {
                        message: contest.message,
                      })}
                    </p>
                    {contest.reviewReason ? (
                      <p className="break-words">
                        {fill(contestLabels.reviewLine, {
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
                      aria-label={fill(contestLabels.contestAria, {
                        action: title,
                      })}
                      onClick={() => setActive(notice.actionId)}
                    >
                      {contestLabels.contest}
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
        labels={contestLabels}
      />
    </>
  );
}
