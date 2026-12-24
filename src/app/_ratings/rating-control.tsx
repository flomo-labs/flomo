"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/icon";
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
import { rateItem, removeRating, type RatingActionResult } from "./actions";

export type RatingControlLabels = {
  stars: StarRatingLabels;
  remove: string;
  done: string;
  cancel: string;
  failed: string;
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
}: {
  target: { titleId: string } | { episodeId: string };
  value: number | null;
  canRate: boolean;
  labels: RatingControlLabels;
  // `page`: tela do episódio (#561), só as estrelas grandes, sem lixeira;
  // tocar na nota marcada de novo a remove.
  layout?: "row" | "page";
  // Chamado depois de gravar ou remover a nota (a folha dos Seguintes relê o
  // estado).
  onChanged?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  // Celular: a nota vira um botão que abre um bottom sheet. A nota escolhida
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
          size="xl"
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
    // No celular o botão da nota pode ocupar também a coluna do check (que só
    // ocupa a primeira linha do card do episódio).
    <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
      <div className="hidden flex-wrap items-center gap-2 sm:flex">
        <StarRating
          value={value}
          disabled={pending}
          onChange={rate}
          labels={labels.stars}
        />
        {value !== null ? (
          // Só o ícone, para ocupar pouco espaço; o nome vem do aria-label e
          // do title (dica ao passar o mouse).
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="rounded-full text-muted-foreground"
            aria-label={labels.remove}
            title={labels.remove}
            disabled={pending}
            onClick={remove}
          >
            <Icon name="trash" />
          </Button>
        ) : null}
      </div>
      <div className="sm:hidden">
        <Button
          type="button"
          variant="outline"
          aria-label={labels.stars.group}
          title={labels.stars.group}
          onClick={() => {
            setDraft(value);
            setOpen(true);
          }}
          className="rounded-full px-3"
        >
          <StarRating
            size="xs"
            value={value}
            labels={{ ...labels.stars, readOnly: undefined }}
          />
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader className="max-sm:text-center">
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
          <DialogFooter>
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
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
