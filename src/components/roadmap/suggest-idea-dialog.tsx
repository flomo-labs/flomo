"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import {
  findSimilarIdeasAction,
  suggestIdeaAction,
} from "@/app/_ideas/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  IDEA_DESCRIPTION_MAX_LENGTH,
  IDEA_TITLE_MAX_LENGTH,
  IDEA_TITLE_MIN_LENGTH,
  VOTABLE_IDEA_STATUSES,
} from "@/contracts/idea";
import type { SimilarIdea } from "@/domain/idea/ports";
import { fill, type IdeaLabels } from "./labels";
import { VoteButton } from "./vote-button";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

export type SuggestDraft = { title: string; details: string };

// Diálogo (bottom sheet no celular) para sugerir uma ideia (#266). Título e
// detalhes ficam no estado de quem usa (`draft`), então fechar sem querer não
// perde o texto. Enquanto digita o título, mostra até 3 ideias parecidas com
// botão de voto: votar em vez de duplicar.
export function SuggestIdeaDialog({
  open,
  onOpenChange,
  draft,
  onDraftChange,
  onSubmitted,
  voteState,
  onToggleVote,
  labels,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: SuggestDraft;
  onDraftChange: (draft: SuggestDraft) => void;
  onSubmitted: () => void;
  voteState: (idea: SimilarIdea) => { voted: boolean; voteCount: number };
  onToggleVote: (idea: SimilarIdea) => void;
  labels: IdeaLabels;
}) {
  const [similar, setSimilar] = useState<SimilarIdea[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const title = draft.title.trim();
  const showSimilar = open && title.length >= IDEA_TITLE_MIN_LENGTH;

  useEffect(() => {
    if (!open || title.length < IDEA_TITLE_MIN_LENGTH) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const result = await findSimilarIdeasAction({ title });
        if (!cancelled) setSimilar(result.ok ? result.value : []);
      } catch {
        if (!cancelled) setSimilar([]);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, title]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    startTransition(async () => {
      try {
        const result = await suggestIdeaAction({
          title: draft.title,
          description: draft.details,
        });
        if (!result.ok) {
          const code = result.error.code;
          setError(
            code === "INVALID_INPUT"
              ? labels.form.invalid
              : code === "RATE_LIMITED"
                ? RATE_LIMITED_MESSAGE
                : code === "TOO_MANY_PENDING"
                  ? labels.form.tooManyPending
                  : result.error.message || labels.form.failed,
          );
          return;
        }
        if (result.value.created) toast.success(labels.form.success);
        else toast.info(labels.form.duplicate);
        onDraftChange({ title: "", details: "" });
        onOpenChange(false);
        onSubmitted();
      } catch {
        setError(labels.form.failed);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{labels.form.title}</DialogTitle>
          <DialogDescription>{labels.form.description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogBody>
            <FormField
              id="ideia-titulo"
              label={labels.form.titleLabel}
              hint={fill(labels.form.counter, {
                count: draft.title.length,
                max: IDEA_TITLE_MAX_LENGTH,
              })}
            >
              {(control) => (
                <Input
                  {...control}
                  value={draft.title}
                  maxLength={IDEA_TITLE_MAX_LENGTH}
                  required
                  autoComplete="off"
                  onChange={(e) =>
                    onDraftChange({ ...draft, title: e.target.value })
                  }
                />
              )}
            </FormField>
            {showSimilar && similar.length > 0 ? (
              <section
                aria-label={labels.form.similarTitle}
                className="grid gap-2"
              >
                <p className="text-sm font-semibold">
                  {labels.form.similarTitle}
                  <span className="font-normal text-muted-foreground">
                    {" · "}
                    {labels.form.similarHint}
                  </span>
                </p>
                <ul className="grid gap-2">
                  {similar.map((idea) => {
                    const state = voteState(idea);
                    return (
                      <li
                        key={idea.id}
                        className="flex items-center gap-3 rounded-card bg-surface-raised p-2"
                      >
                        <span className="min-w-0 flex-1 break-words">
                          {idea.title}
                        </span>
                        <VoteButton
                          title={idea.title}
                          voted={state.voted}
                          count={state.voteCount}
                          closed={
                            !(
                              VOTABLE_IDEA_STATUSES as readonly string[]
                            ).includes(idea.status)
                          }
                          onToggle={() => onToggleVote(idea)}
                          labels={labels}
                        />
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}
            <FormField
              id="ideia-detalhes"
              label={labels.form.detailsLabel}
              hint={fill(labels.form.counter, {
                count: draft.details.length,
                max: IDEA_DESCRIPTION_MAX_LENGTH,
              })}
            >
              {(control) => (
                <Textarea
                  {...control}
                  value={draft.details}
                  maxLength={IDEA_DESCRIPTION_MAX_LENGTH}
                  rows={3}
                  onChange={(e) =>
                    onDraftChange({ ...draft, details: e.target.value })
                  }
                />
              )}
            </FormField>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
          </DialogBody>
          <DialogFooter layout="bar">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {labels.form.cancel}
            </Button>
            <Button
              type="submit"
              disabled={pending || title.length < IDEA_TITLE_MIN_LENGTH}
            >
              {pending ? labels.form.submitting : labels.form.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
