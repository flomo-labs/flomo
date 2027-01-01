"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { contestModeration } from "@/app/_moderation/actions";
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
import { CONTEST_MESSAGE_MAX_LENGTH } from "@/contracts/moderation";
import type { NoticeLabels } from "./labels";

// Contestação de uma ação da moderação (#799): a mensagem é obrigatória e a
// pessoa contesta uma vez. Controlado por quem o usa (`actionId` nulo = fechado).
export function ContestDialog({
  actionId,
  onClose,
  labels,
}: {
  actionId: string | null;
  onClose: () => void;
  labels: NoticeLabels;
}) {
  const baseId = useId();
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  function close() {
    if (pending) return;
    setMessage("");
    onClose();
  }

  function submit() {
    if (pending || !actionId || message.trim() === "") return;
    startTransition(async () => {
      try {
        const result = await contestModeration({ actionId, message });
        if (result.ok) {
          toast.success(labels.sent);
          setMessage("");
          onClose();
          return;
        }
        toast.error(
          (labels.errors as Record<string, string>)[result.error.code] ??
            labels.failed,
        );
        if (
          result.error.code === "ALREADY_CONTESTED" ||
          result.error.code === "NOT_FOUND"
        ) {
          setMessage("");
          onClose();
        }
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  return (
    <Dialog open={actionId !== null} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{labels.dialogTitle}</DialogTitle>
          <DialogDescription>{labels.dialogDescription}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <FormField
            id={`${baseId}-message`}
            label={labels.messageLabel}
            hint={labels.messageHint}
          >
            {(control) => (
              <Textarea
                {...control}
                value={message}
                maxLength={CONTEST_MESSAGE_MAX_LENGTH}
                disabled={pending}
                onChange={(e) => setMessage(e.target.value)}
              />
            )}
          </FormField>
        </DialogBody>
        <DialogFooter layout="bar">
          <DialogClose render={<Button variant="outline" disabled={pending} />}>
            {labels.cancel}
          </DialogClose>
          <Button disabled={pending || message.trim() === ""} onClick={submit}>
            {pending ? <Spinner /> : null}
            {labels.send}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
