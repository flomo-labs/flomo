"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { reviewIdeaAction } from "@/app/_ideas/actions";
import { useEarlyAccessAction } from "@/components/early-access/use-early-access-action";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/textarea";
import { IDEA_DECLINE_REASON_MAX_LENGTH } from "@/contracts/idea";
import type { QueuedIdea } from "@/domain/idea/ports";
import { IdeaActionDialog } from "./idea-action-dialog";
import type { IdeaModerationLabels } from "./labels";

// Recusa com motivo curto, que quem sugeriu vê. Monte com `key` por ideia.
export function IdeaDeclineDialog({
  idea,
  onClose,
  labels,
}: {
  idea: QueuedIdea | null;
  onClose: () => void;
  labels: IdeaModerationLabels;
}) {
  const id = useId();
  const [reason, setReason] = useState("");
  const { pending, run } = useEarlyAccessAction(labels.failed);

  return (
    <IdeaActionDialog
      open={idea !== null}
      title={labels.declineTitle}
      description={labels.declineDescription}
      cancelLabel={labels.cancel}
      confirmLabel={labels.decline}
      destructive
      disabled={reason.trim() === ""}
      pending={pending}
      onClose={onClose}
      onConfirm={() => {
        if (!idea) return;
        run(
          () => reviewIdeaAction({ id: idea.id, status: "declined", reason }),
          () => {
            toast.success(labels.declined);
            onClose();
          },
        );
      }}
    >
      <FormField id={id} label={labels.reasonLabel}>
        {(control) => (
          <Textarea
            {...control}
            value={reason}
            maxLength={IDEA_DECLINE_REASON_MAX_LENGTH}
            disabled={pending}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </FormField>
    </IdeaActionDialog>
  );
}
