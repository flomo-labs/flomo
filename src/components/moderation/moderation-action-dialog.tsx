"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { moderateProfile, moderateReport } from "@/app/_moderation/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  MODERATION_REASON_MAX_LENGTH,
  type ProfileField,
} from "@/contracts/moderation";
import type { QueueAction, QueueLabels } from "./labels";

// Confirmação de uma ação do moderador: o motivo é obrigatório e fica no
// registro. Controlado por quem o usa, para o diálogo sobreviver à troca da
// linha quando a fila recarrega. Em `clear_profile` (#818) a pessoa marca os
// campos a limpar; nenhum vem marcado.
export function ModerationActionDialog({
  reportId,
  action,
  fields = [],
  onClose,
  labels,
}: {
  reportId: string;
  action: QueueAction | null;
  // Campos do perfil com conteúdo, só em `clear_profile`.
  fields?: ProfileField[];
  onClose: () => void;
  labels: QueueLabels;
}) {
  const baseId = useId();
  const [reason, setReason] = useState("");
  const [selected, setSelected] = useState<ProfileField[]>([]);
  const [pending, startTransition] = useTransition();
  const clearing = action === "clear_profile";
  const incomplete = reason.trim() === "" || (clearing && !selected.length);

  function reset() {
    setReason("");
    setSelected([]);
  }

  function close() {
    if (pending) return;
    reset();
    onClose();
  }

  function submit() {
    if (pending || !action || incomplete) return;
    startTransition(async () => {
      try {
        let result;
        if (action === "clear_profile") {
          result = await moderateProfile({
            reportId,
            fields: selected,
            reason,
          });
          if (result.ok && result.value.avatarFileKept) {
            toast.warning(labels.avatarFileKept);
          }
        } else {
          result = await moderateReport({ reportId, action, reason });
        }
        if (result.ok) {
          toast.success(labels.done);
          reset();
          onClose();
          return;
        }
        toast.error(
          clearing && result.error.code === "CONFLICT"
            ? labels.nothingToClear
            : ((labels.errors as Record<string, string>)[result.error.code] ??
                labels.failed),
        );
        // Denúncia já tratada ou alvo sumido: a fila mudou, fecha o diálogo.
        if (
          result.error.code === "ALREADY_HANDLED" ||
          result.error.code === "NOT_FOUND"
        ) {
          reset();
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
          {clearing ? (
            <fieldset className="flex flex-col gap-3">
              <legend className="mb-3 text-sm font-medium">
                {labels.fieldsLegend}
              </legend>
              {fields.map((field) => (
                <Label key={field} className="gap-2 font-normal">
                  <Checkbox
                    checked={selected.includes(field)}
                    disabled={pending}
                    onCheckedChange={(checked) =>
                      setSelected((current) =>
                        checked
                          ? [...current, field]
                          : current.filter((f) => f !== field),
                      )
                    }
                  />
                  {labels.fields[field]}
                </Label>
              ))}
            </fieldset>
          ) : null}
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
          <Button
            variant={
              action === "remove" || clearing ? "destructive" : "default"
            }
            disabled={pending || incomplete}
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
