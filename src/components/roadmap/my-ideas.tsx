"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteMyIdeaAction } from "@/app/_ideas/actions";
import { Icon } from "@/components/icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { MyIdea } from "@/domain/idea/ports";
import { fill, votesText, type IdeaLabels } from "./labels";

// "Minhas sugestões" (#266): bloco recolhível, só para quem enviou ideias.
// Pendentes mostram "Em análise, só você vê" e podem ser apagadas, recusadas
// mostram o motivo e duplicadas dizem para qual ideia foram unidas.
export function MyIdeas({
  ideas,
  labels,
}: {
  ideas: MyIdea[];
  labels: IdeaLabels;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  if (ideas.length === 0) return null;

  function remove(idea: MyIdea) {
    if (pending) return;
    startTransition(async () => {
      try {
        const result = await deleteMyIdeaAction(idea.id);
        if (!result.ok) {
          toast.error(result.error.message || labels.mine.deleteFailed);
          return;
        }
        toast.success(labels.mine.deleted);
        router.refresh();
      } catch {
        toast.error(labels.mine.deleteFailed);
      }
    });
  }

  return (
    <Card variant="raised" padding="none" render={<section />}>
      <h2 className="text-section-title">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="minhas-sugestoes"
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-touch w-full items-center justify-between gap-3 rounded-card px-4 py-3 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span>
            {labels.mine.title} ({ideas.length})
          </span>
          <Icon
            name={open ? "chevronDown" : "chevronForward"}
            className="size-4 text-muted-foreground"
          />
        </button>
      </h2>
      {open ? (
        <ul id="minhas-sugestoes" className="flex flex-col gap-3 px-4 pb-4">
          {ideas.map((idea) => (
            <li key={idea.id} className="flex items-start gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold break-words">
                    {idea.title}
                  </span>
                  <Badge variant="outline">{labels.status[idea.status]}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {idea.status === "pending_review"
                    ? labels.mine.pendingNote
                    : idea.status === "declined"
                      ? idea.declineReason
                        ? fill(labels.mine.declined, {
                            reason: idea.declineReason,
                          })
                        : labels.mine.declinedNoReason
                      : idea.status === "merged" && idea.mergedInto
                        ? fill(labels.mine.merged, {
                            title: idea.mergedInto.title,
                          })
                        : votesText(labels, idea.voteCount)}
                </p>
              </div>
              {idea.status === "pending_review" ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  aria-label={fill(labels.mine.deleteAria, {
                    title: idea.title,
                  })}
                  onClick={() => remove(idea)}
                >
                  {labels.mine.delete}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}
