"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/icon";
import { StarRating, type StarRatingLabels } from "@/components/star-rating";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ComparisonAnswer } from "@/contracts/rating";
import type { ComparisonStep } from "@/domain/rating/compare";
import { rateItem } from "./actions";
import { compareItemRating } from "./comparison-actions";
import { ComparisonChoice } from "./comparison-choice";

type Target = { titleId: string } | { episodeId: string };
type Asked = Extract<ComparisonStep, { status: "ask" }>;

export type ComparisonLabels = {
  trigger: string;
  close: string;
  question: string;
  // "Pergunta n de até 4", uma por rodada.
  rounds: readonly string[];
  same: string;
  skip: string;
  suggestion: string;
  save: string;
  notNow: string;
  // Com `{min}`, `{distinct}`, `{rated}` e `{current}`.
  insufficient: string;
  inconclusive: string;
  loading: string;
  retry: string;
  failed: string;
};

function episodeDetail(item: Asked["other"]) {
  return item.episodeNumber === null
    ? null
    : `T${item.seasonNumber} · E${item.episodeNumber}`;
}

// Tira-teima (#286): botão junto das estrelas que abre a folha de comparação. A nota sugerida só é salva em "Salvar nota".
export function RatingComparison({
  target,
  starLabels,
  labels,
}: {
  target: Target;
  starLabels: StarRatingLabels;
  labels: ComparisonLabels;
}) {
  const [open, setOpen] = useState(false);
  // Uma sessão por abertura: fechar descarta o caminho.
  const [sessionId, setSessionId] = useState("");
  const [step, setStep] = useState<ComparisonStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load(
    session: string,
    answer?: { other: Target; choice: ComparisonAnswer },
  ) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await compareItemRating({
          item: target,
          sessionId: session,
          answer,
        });
        if (result.ok) setStep(result.value);
        else setError(result.error.message || labels.failed);
      } catch {
        setError(labels.failed);
      }
    });
  }

  function start() {
    const session = crypto.randomUUID();
    setSessionId(session);
    setStep(null);
    setOpen(true);
    load(session);
  }

  function choose(asked: Asked, choice: ComparisonAnswer) {
    const { titleId, episodeId } = asked.other;
    load(sessionId, {
      other: episodeId ? { episodeId } : { titleId },
      choice,
    });
  }

  function save(halfStars: number) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await rateItem({ ...target, halfStars });
        if (result.ok) setOpen(false);
        else setError(result.error.message || labels.failed);
      } catch {
        setError(labels.failed);
      }
    });
  }

  return (
    <>
      {/* Celular: botão com nome, na largura do cartão. De `md` para cima:
          só o ícone, ao lado das estrelas, com o nome na dica. */}
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="basis-full rounded-full md:hidden"
        onClick={start}
      >
        <Icon name="compare" className="size-5 text-accent-text" />
        {labels.trigger}
      </Button>
      <IconButton
        type="button"
        aria-label={labels.trigger}
        title={labels.trigger}
        className="hidden text-accent-text md:inline-flex"
        onClick={start}
      >
        <Icon name="compare" className="size-6" />
      </IconButton>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader closeLabel={labels.close}>
            <DialogTitle>{labels.trigger}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <div aria-live="polite" className="flex flex-col gap-4">
              {step?.status === "ask" ? (
                <>
                  <div className="flex flex-col gap-1 text-center">
                    <p className="font-medium">{labels.question}</p>
                    <p className="text-xs text-muted-foreground">
                      {labels.rounds[step.round - 1]}
                    </p>
                  </div>
                  <div className="mx-auto grid w-full max-w-72 grid-cols-2 gap-3">
                    <ComparisonChoice
                      name={step.subject.name}
                      detail={episodeDetail(step.subject)}
                      posterPath={step.subject.posterPath}
                      disabled={pending}
                      onChoose={() => choose(step, "subject")}
                    />
                    <ComparisonChoice
                      name={step.other.name}
                      detail={episodeDetail(step.other)}
                      posterPath={step.other.posterPath}
                      disabled={pending}
                      onChoose={() => choose(step, "other")}
                    />
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      className="rounded-full"
                      disabled={pending}
                      onClick={() => choose(step, "same")}
                    >
                      {labels.same}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="rounded-full"
                      disabled={pending}
                      onClick={() => choose(step, "skip")}
                    >
                      {labels.skip}
                    </Button>
                  </div>
                </>
              ) : null}
              {step?.status === "done" ? (
                <div className="flex flex-col items-center gap-3 text-center">
                  <p className="font-medium">{labels.suggestion}</p>
                  <StarRating
                    size="lg"
                    value={step.halfStars}
                    labels={{
                      ...starLabels,
                      readOnly: starLabels.options[step.halfStars - 1],
                    }}
                  />
                  <p className="text-sm text-muted-foreground">
                    {starLabels.options[step.halfStars - 1]}
                  </p>
                </div>
              ) : null}
              {step?.status === "insufficient" ? (
                <p className="text-center">
                  {labels.insufficient
                    .replace("{min}", String(step.minRated))
                    .replace("{distinct}", String(step.minDistinct))
                    .replace("{rated}", String(step.rated))
                    .replace("{current}", String(step.distinct))}
                </p>
              ) : null}
              {step?.status === "inconclusive" ? (
                <p className="text-center">{labels.inconclusive}</p>
              ) : null}
              {!step && !error ? (
                <p className="text-center text-muted-foreground">
                  {labels.loading}
                </p>
              ) : null}
              {error ? (
                <div className="flex flex-col items-center gap-2">
                  <p role="alert" className="text-sm text-destructive">
                    {error}
                  </p>
                  {!step ? (
                    <Button
                      type="button"
                      variant="secondary"
                      className="rounded-full"
                      disabled={pending}
                      onClick={() => load(sessionId)}
                    >
                      {labels.retry}
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </DialogBody>
          {step?.status === "done" ? (
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                onClick={() => setOpen(false)}
              >
                {labels.notNow}
              </Button>
              <Button
                type="button"
                className="rounded-full"
                disabled={pending}
                onClick={() => save(step.halfStars)}
              >
                {labels.save}
              </Button>
            </DialogFooter>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
