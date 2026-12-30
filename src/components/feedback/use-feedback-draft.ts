"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { submitFeedback } from "@/app/_early-access/feedback-actions";
import type { FeedbackKind } from "@/contracts/feature-feedback";

const FAILED = "Não foi possível enviar. Tente de novo.";

// Estado e envio do formulário de feedback. O cartão pede a nota e o botão
// aceita nota ou texto, como o contrato exige.
export function useFeedbackDraft(
  featureKey: string,
  kind: FeedbackKind,
  onDone: () => void,
) {
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [weekly, setWeekly] = useState("");
  const [extra, setExtra] = useState("");
  const [pending, startTransition] = useTransition();

  const canSend =
    rating !== null || (kind === "button" && comment.trim() !== "");

  function reset() {
    setRating(null);
    setComment("");
    setWeekly("");
    setExtra("");
  }

  function send() {
    if (pending || !canSend) return;
    startTransition(async () => {
      try {
        const result = await submitFeedback({
          featureKey,
          kind,
          rating: rating ?? undefined,
          comment,
          wouldUseWeekly: weekly || undefined,
          extraAnswer: extra || undefined,
        });
        // Já respondido em outra aba ou aparelho: encerra do mesmo jeito.
        if (result.ok || result.error.code === "ALREADY_ANSWERED") {
          toast.success("Obrigado pelo feedback.");
          reset();
          onDone();
          return;
        }
        toast.error(result.error.message || FAILED);
      } catch {
        toast.error(FAILED);
      }
    });
  }

  return {
    rating,
    setRating,
    comment,
    setComment,
    weekly,
    setWeekly,
    extra,
    setExtra,
    pending,
    canSend,
    send,
    reset,
  };
}

export type FeedbackDraft = ReturnType<typeof useFeedbackDraft>;
