"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { moderateReport } from "@/app/_moderation/actions";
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
  type ModerationAction,
} from "@/contracts/moderation";
import type { QueueLabels } from "./labels";

// Confirmação de uma ação do moderador: o motivo é obrigatório e fica no
// registro. Controlado por quem o usa, para o diálogo sobreviver à troca da
// linha quando a fila recarrega.
export function ModerationActionDialog({
  reportId,
  action,
  onClose,
  labels,
}: {
  reportId: string;
  action: ModerationAction | null;
  onClose: () => void;
  labels: QueueLabels;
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
    if (pending || !action || reason.trim() === "") return;
    startTransition(async () => {
      try {
        const result = await moderateReport({ reportId, action, reason });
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
        // Denúncia já tratada ou alvo sumido: a fila mudou, fecha o diálogo.
        if (
          result.error.code === "ALREADY_HANDLED" ||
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
    <Dialog open={action !== null} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{action ? labels.dialogTitle[action] : ""}</DialogTitle>
          <DialogDescription>
            {action ? labels.dialogDescription[action] : ""}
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
        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={pending} />}>
            {labels.cancel}
          </DialogClose>
          <Button
            variant={action === "remove" ? "destructive" : "default"}
            disabled={pending || reason.trim() === ""}
            onClick={submit}
          >
            {pending ? <Spinner /> : null}
            {labels.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
