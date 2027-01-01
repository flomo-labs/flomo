"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { decideContest } from "@/app/_moderation/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogBody,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  MODERATION_REASON_MAX_LENGTH,
  type ContestDecision,
} from "@/contracts/moderation";
import type { ReviewDialogLabels } from "./labels";

// Decisão de uma contestação (#799): manter ou desfazer a ação, com motivo
// obrigatório que a pessoa moderada lê.
export function ContestReviewDialog({
  contestId,
  decision,
  onClose,
  labels,
}: {
  contestId: string;
  decision: ContestDecision | null;
  onClose: () => void;
  labels: ReviewDialogLabels;
}) {
  const baseId = useId();
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();

  function close() {
    if (pending) return;
    setReason("");
    onClose();
  }

  function submit() {
    if (pending || !decision || reason.trim() === "") return;
    startTransition(async () => {
      try {
        const result = await decideContest({ contestId, decision, reason });
        if (result.ok) {
          toast.success(labels.done);
          setReason("");
          onClose();
          return;
        }
        toast.error(
          (labels.errors as Record<string, string>)[result.error.code] ??
            labels.failed,
        );
        if (
          result.error.code === "ALREADY_REVIEWED" ||
          result.error.code === "NOT_FOUND"
        ) {
          setReason("");
          onClose();
        }
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  return (
    <Dialog open={decision !== null} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {decision ? labels.dialogTitle[decision] : ""}
          </DialogTitle>
          <DialogDescription>
            {decision ? labels.dialogDescription[decision] : ""}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <FormField
            id={`${baseId}-reason`}
            label={labels.reasonLabel}
            hint={labels.reasonHint}
          >
            {(control) => (
              <Textarea
                {...control}
                value={reason}
                maxLength={MODERATION_REASON_MAX_LENGTH}
                disabled={pending}
                onChange={(e) => setReason(e.target.value)}
              />
            )}
          </FormField>
        </DialogBody>
        <DialogFooter layout="bar">
          <DialogClose render={<Button variant="outline" disabled={pending} />}>
            {labels.cancel}
          </DialogClose>
          <Button disabled={pending || reason.trim() === ""} onClick={submit}>
            {pending ? <Spinner /> : null}
            {labels.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
