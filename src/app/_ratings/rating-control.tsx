"use client";

import { useState, useTransition } from "react";
import { StarRating, type StarRatingLabels } from "@/components/star-rating";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogBody,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { rateItem, removeRating, type RatingActionResult } from "./actions";

export type RatingControlLabels = {
  stars: StarRatingLabels;
  remove: string;
  done: string;
  cancel: string;
  failed: string;
  // "Sem sua nota", na linha do episódio.
  none: string;
};

// Nota do usuário num filme ou episódio. Sem `canRate` (item não assistido,
// que desde a 0086 não guarda nota) a nota só pode ser removida.
export function RatingControl({
  target,
  value,
  canRate,
  labels,
  layout = "row",
  onChanged,
  className,
}: {
  target: { titleId: string } | { episodeId: string };
  value: number | null;
  canRate: boolean;
  labels: RatingControlLabels;
  // `page`: tela do episódio (#561), só as estrelas grandes; tocar na nota
  // marcada de novo a remove. `row`: estrelas pequenas que abrem a folha.
  layout?: "row" | "page";
  // Chamado depois de gravar ou remover a nota (a folha dos Seguintes relê o
  // estado).
  onChanged?: () => void;
  // Posição do botão na linha do episódio.
  className?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // Na linha, a nota é um botão que abre uma folha (ou janela). A nota escolhida
  // no sheet é um rascunho: só grava em "Concluir"; fechar descarta.
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<number | null>(value);

  function run(action: () => Promise<RatingActionResult>) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) setError(result.error.message || labels.failed);
        else onChanged?.();
      } catch {
        setError(labels.failed);
      }
    });
  }

  const rate = canRate
    ? (halfStars: number) => run(() => rateItem({ ...target, halfStars }))
    : undefined;
  const remove = () => run(() => removeRating(target));
  const finish = () => {
    setOpen(false);
    if (draft !== null && draft !== value) rate?.(draft);
  };

  if (layout === "page" && canRate) {
    return (
      <div className="flex flex-col items-center gap-1 lg:items-start">
        <StarRating
          size="card"
          value={value}
          disabled={pending}
          onChange={rate}
          onReselect={value !== null ? remove : undefined}
          labels={labels.stars}
        />
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label={labels.stars.group}
        title={labels.stars.group}
        onClick={() => {
          setDraft(value);
          setOpen(true);
        }}
        className={cn(
          "relative inline-flex items-center rounded-field text-xs text-muted-foreground outline-none before:absolute before:-inset-x-1.5 before:-inset-y-3.5 focus-visible:ring-3 focus-visible:ring-ring/50",
          className,
        )}
      >
        {value !== null ? (
          <StarRating
            size="sm"
            value={value}
            labels={{ ...labels.stars, readOnly: undefined }}
          />
        ) : (
          labels.none
        )}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{labels.stars.group}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <div className="flex flex-col items-center gap-3">
              <StarRating
                size="lg"
                value={draft}
                disabled={pending}
                onChange={canRate ? setDraft : undefined}
                labels={labels.stars}
              />
              {value !== null ? (
                <Button
                  type="button"
                  variant="destructive"
                  className="rounded-full"
                  disabled={pending}
                  onClick={() => {
                    setOpen(false);
                    remove();
                  }}
                >
                  {labels.remove}
                </Button>
              ) : null}
            </div>
          </DialogBody>
          <DialogFooter layout="bar">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                />
              }
            >
              {labels.cancel}
            </DialogClose>
            <Button
              type="button"
              className="rounded-full"
              disabled={pending}
              onClick={finish}
            >
              {labels.done}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {error ? (
        <p role="alert" className="col-span-full text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </>
  );
}
