"use client";

import { useState } from "react";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { Button } from "@/components/ui/button";
import type { ContestDecision } from "@/contracts/moderation";
import type { OpenContest } from "@/domain/moderation/ports";
import { ContestReviewDialog } from "./contest-review-dialog";
import { fill, formatDate, type ContestLabels } from "./labels";

// Fila de contestações abertas (#799), as mais antigas primeiro. Quem agiu na
// ação original vê a contestação, mas outra pessoa decide.
export function ContestQueue({
  contests,
  currentUserId,
  labels,
}: {
  contests: OpenContest[];
  currentUserId: string;
  labels: ContestLabels;
}) {
  const [active, setActive] = useState<{
    contestId: string;
    decision: ContestDecision;
  } | null>(null);

  if (contests.length === 0) {
    return <p className="text-sm text-muted-foreground">{labels.empty}</p>;
  }
  return (
    <>
      <SettingsRows>
        {contests.map((c) => (
          <SettingsRow key={c.id} className="items-start">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p className="text-sm text-muted-foreground">
                {fill(labels.contestedAt, { date: formatDate(c.createdAt) })}
              </p>
              <p className="text-sm break-words">
                {fill(labels.actionLine, {
                  action: labels.actions[c.action],
                  date: formatDate(c.actionAt),
                  reason: c.actionReason,
                })}
              </p>
              {c.comment ? (
                <blockquote className="rounded-field bg-field-fill p-3 text-sm break-words whitespace-pre-wrap">
                  {c.comment.body}
                </blockquote>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {labels.commentGone}
                </p>
              )}
              <p className="text-sm break-words">
                {fill(labels.messageLine, { message: c.message })}
              </p>
              {c.actorId === currentUserId ? (
                <p className="text-sm text-muted-foreground">
                  {labels.ownAction}
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setActive({ contestId: c.id, decision: "uphold" })
                    }
                  >
                    {labels.uphold}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setActive({ contestId: c.id, decision: "reverse" })
                    }
                  >
                    {labels.reverse}
                  </Button>
                </div>
              )}
            </div>
          </SettingsRow>
        ))}
      </SettingsRows>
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
