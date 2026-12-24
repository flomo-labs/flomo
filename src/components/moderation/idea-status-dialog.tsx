"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { reviewIdeaAction } from "@/app/_ideas/actions";
import { useEarlyAccessAction } from "@/components/early-access/use-early-access-action";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PUBLISHED_IDEA_STATUSES, type IdeaStatus } from "@/contracts/idea";
import type { QueuedIdea } from "@/domain/idea/ports";
import messages from "@/messages/pt-BR.json";
import { IdeaActionDialog } from "./idea-action-dialog";
import type { IdeaModerationLabels } from "./labels";

// Os nomes dos status são os mesmos da página pública.
const STATUS: Record<IdeaStatus, string> = messages.emBreve.status;

// Muda o andamento de uma ideia publicada, com o progresso quando está em
// desenvolvimento. Monte com `key` por ideia.
export function IdeaStatusDialog({
  idea,
  onClose,
  labels,
}: {
  idea: QueuedIdea | null;
  onClose: () => void;
  labels: IdeaModerationLabels;
}) {
  const id = useId();
  const [status, setStatus] = useState(
    (idea?.status ?? "open") as (typeof PUBLISHED_IDEA_STATUSES)[number],
  );
  const [progress, setProgress] = useState(idea?.progress?.toString() ?? "");
  const { pending, run } = useEarlyAccessAction(labels.failed);
  const inDevelopment = status === "in_development";
  const value = progress.trim() === "" ? undefined : Number(progress);
  const invalid =
    inDevelopment &&
    value !== undefined &&
    !(Number.isInteger(value) && value >= 0 && value <= 100);

  return (
    <IdeaActionDialog
      open={idea !== null}
      title={labels.statusTitle}
      description={labels.statusDescription}
      cancelLabel={labels.cancel}
      confirmLabel={labels.save}
      disabled={invalid}
      pending={pending}
      onClose={onClose}
      onConfirm={() => {
        if (!idea) return;
        run(
          () =>
            reviewIdeaAction({
              id: idea.id,
              status,
              ...(inDevelopment && value !== undefined
                ? { progress: value }
                : {}),
            }),
          () => {
            toast.success(labels.statusSaved);
            onClose();
          },
        );
      }}
    >
      <FormField id={`${id}-status`} label={labels.statusLabel}>
        {(control) => (
          <Select
            value={status}
            disabled={pending}
            onValueChange={(next) => setStatus(next as typeof status)}
          >
            <SelectTrigger {...control}>
              <SelectValue>{STATUS[status]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {PUBLISHED_IDEA_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {STATUS[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </FormField>
      {inDevelopment ? (
        <FormField
          id={`${id}-progress`}
          label={labels.progressLabel}
          hint={labels.progressHint}
          invalid={invalid}
        >
          {(control) => (
            <Input
              {...control}
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              value={progress}
              disabled={pending}
              onChange={(e) => setProgress(e.target.value)}
            />
          )}
        </FormField>
      ) : null}
    </IdeaActionDialog>
  );
}
