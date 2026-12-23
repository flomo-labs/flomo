"use client";

import { useState } from "react";
import { fill } from "@/components/early-access/labels";
import { SettingsSection } from "@/components/settings-section";
import type { QueuedIdea } from "@/domain/idea/ports";
import { IdeaDeclineDialog } from "./idea-decline-dialog";
import { IdeaMergeDialog } from "./idea-merge-dialog";
import { IdeaOrderReset } from "./idea-order-reset";
import { IdeaStatusDialog } from "./idea-status-dialog";
import type { IdeaModerationLabels } from "./labels";
import { PendingIdeaList } from "./pending-idea-list";
import { PublishedIdeaList } from "./published-idea-list";

type Target = { action: "decline" | "merge" | "status"; idea: QueuedIdea };

// Seção "Ideias" de /admin (#934): fila em análise, publicadas na ordem da
// página e lançadas. As listas vêm do servidor e se atualizam após cada ação.
export function IdeaModeration({
  pending,
  hasMorePending,
  published,
  labels,
}: {
  pending: QueuedIdea[];
  hasMorePending: boolean;
  published: QueuedIdea[];
  labels: IdeaModerationLabels;
}) {
  const [target, setTarget] = useState<Target | null>(null);
  const close = () => setTarget(null);
  const current = published.filter((i) => i.status !== "shipped");
  const shipped = published.filter((i) => i.status === "shipped");
  const of = (action: Target["action"]) =>
    target?.action === action ? target.idea : null;
  const edit = (idea: QueuedIdea) => setTarget({ action: "status", idea });

  return (
    <>
      <SettingsSection
        title={labels.queueTitle}
        description={labels.queueDescription}
      >
        <PendingIdeaList
          ideas={pending}
          onDecline={(idea) => setTarget({ action: "decline", idea })}
          onMerge={(idea) => setTarget({ action: "merge", idea })}
          labels={labels}
        />
        {hasMorePending ? (
          <p className="text-sm text-muted-foreground">
            {fill(labels.queueMore, { count: String(pending.length) })}
          </p>
        ) : null}
      </SettingsSection>
      <SettingsSection
        title={labels.publishedTitle}
        description={labels.publishedDescription}
      >
        {current.some((i) => i.manualPosition !== null) ? (
          <IdeaOrderReset labels={labels} />
        ) : null}
        <PublishedIdeaList
          ideas={current}
          movable
          caption={labels.publishedTitle}
          empty={labels.publishedEmpty}
          onEdit={edit}
          labels={labels}
        />
      </SettingsSection>
      <SettingsSection
        title={labels.shippedTitle}
        description={labels.shippedDescription}
      >
        <PublishedIdeaList
          ideas={shipped}
          caption={labels.shippedTitle}
          empty={labels.shippedEmpty}
          onEdit={edit}
          labels={labels}
        />
      </SettingsSection>
      <IdeaDeclineDialog
        key={`decline-${of("decline")?.id}`}
        idea={of("decline")}
        onClose={close}
        labels={labels}
      />
      <IdeaMergeDialog
        key={`merge-${of("merge")?.id}`}
        idea={of("merge")}
        targets={published}
        onClose={close}
        labels={labels}
      />
      <IdeaStatusDialog
        key={`status-${of("status")?.id}`}
        idea={of("status")}
        onClose={close}
        labels={labels}
      />
    </>
  );
}
