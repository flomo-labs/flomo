"use client";

import { useId } from "react";
import { StarRating, type StarRatingLabels } from "@/components/star-rating";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/textarea";
import { FEEDBACK_COMMENT_MAX } from "@/contracts/feature-feedback";
import { ChoiceQuestion } from "./choice-question";
import {
  FEATURE_QUESTIONS,
  WEEKLY_CHOICES,
  WEEKLY_QUESTION,
} from "./feature-questions";
import type { FeedbackDraft } from "./use-feedback-draft";

const STAR_LABELS: StarRatingLabels = {
  group: "Sua nota",
  options: Array.from({ length: 10 }, (_, i) => `${(i + 1) / 2} de 5`),
};

// Campos do feedback, os mesmos no cartão e no diálogo. Depois de desfazer
// (`undone`), o texto vem primeiro e pergunta o que atrapalhou.
export function FeedbackFields({
  featureKey,
  draft,
  undone = false,
}: {
  featureKey: string;
  draft: FeedbackDraft;
  undone?: boolean;
}) {
  const id = useId();
  const own = FEATURE_QUESTIONS[featureKey];
  const comment = (
    <FormField
      id={id}
      label={undone ? "O que atrapalhou?" : "O que faltou ou atrapalhou?"}
      hint="Não inclua dados de outras pessoas."
    >
      {(control) => (
        <Textarea
          {...control}
          value={draft.comment}
          maxLength={FEEDBACK_COMMENT_MAX}
          rows={undone ? 4 : 2}
          autoFocus={false}
          disabled={draft.pending}
          onChange={(event) => draft.setComment(event.target.value)}
        />
      )}
    </FormField>
  );
  return (
    <>
      {undone ? comment : null}
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">Sua nota</p>
        <StarRating
          whole
          size="lg"
          value={draft.rating === null ? null : draft.rating * 2}
          onChange={(half) => draft.setRating(half / 2)}
          onReselect={() => draft.setRating(null)}
          disabled={draft.pending}
          labels={STAR_LABELS}
        />
      </div>
      {undone ? null : comment}
      <ChoiceQuestion
        question={WEEKLY_QUESTION}
        choices={WEEKLY_CHOICES}
        value={draft.weekly}
        onChange={draft.setWeekly}
        disabled={draft.pending}
      />
      {own ? (
        <ChoiceQuestion
          question={own.question}
          choices={own.choices}
          value={draft.extra}
          onChange={draft.setExtra}
          disabled={draft.pending}
        />
      ) : null}
    </>
  );
}
