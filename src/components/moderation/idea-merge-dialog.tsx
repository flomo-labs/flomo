"use client";

import { useId, useState } from "react";
import { toast } from "sonner";
import { mergeIdeasAction } from "@/app/_ideas/actions";
import { useEarlyAccessAction } from "@/components/early-access/use-early-access-action";
import { FormField } from "@/components/ui/form-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { QueuedIdea } from "@/domain/idea/ports";
import { IdeaActionDialog } from "./idea-action-dialog";
import type { IdeaModerationLabels } from "./labels";

// Junta a duplicata a uma ideia publicada. Monte com `key` por ideia.
export function IdeaMergeDialog({
  idea,
  targets,
  onClose,
  labels,
}: {
  idea: QueuedIdea | null;
  targets: QueuedIdea[];
  onClose: () => void;
  labels: IdeaModerationLabels;
}) {
  const id = useId();
  const [intoId, setIntoId] = useState<string | null>(null);
  const { pending, run } = useEarlyAccessAction(labels.failed);
  const target = targets.find((t) => t.id === intoId);

  return (
    <IdeaActionDialog
      open={idea !== null}
      title={labels.mergeTitle}
      description={
        targets.length ? labels.mergeDescription : labels.mergeNoTarget
      }
      cancelLabel={labels.cancel}
      confirmLabel={labels.merge}
      disabled={!target}
      pending={pending}
      onClose={onClose}
      onConfirm={() => {
        if (!idea || !target) return;
        run(
          () => mergeIdeasAction({ id: idea.id, intoId: target.id }),
          () => {
            toast.success(labels.merged);
            onClose();
          },
        );
      }}
    >
      {targets.length ? (
        <FormField id={id} label={labels.mergeTarget}>
          {(control) => (
            <Select
              value={intoId}
              disabled={pending}
              onValueChange={(next) => setIntoId(next as string)}
            >
              <SelectTrigger {...control}>
                <SelectValue>
                  {target?.title ?? labels.mergePlaceholder}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {targets.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
      ) : null}
    </IdeaActionDialog>
  );
}
