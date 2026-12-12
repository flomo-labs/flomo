"use client";

import { useState } from "react";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { Button } from "@/components/ui/button";
import type { ContestDecision } from "@/contracts/moderation";
import type { OpenSanctionContest } from "@/domain/moderation/ports";
import { ContestReviewDialog } from "./contest-review-dialog";
import {
  fill,
  formatDate,
  type SanctionContestLabels,
  type SanctionLabels,
} from "./labels";

// Fila de contestações de sanção (#801), as mais antigas primeiro. Quem
// aplicou a sanção vê a contestação, mas outra pessoa decide; banimento só
// quem administra decide (o banco confere).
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
                  kind: kinds[c.kind],
                  date: formatDate(c.actionAt),
                  reason: c.actionReason,
                })}
              </p>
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
