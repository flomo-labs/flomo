"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  cancelRound,
  changeTitleHidden,
  changeTitleStatus,
  removeFromLibrary,
  startRound,
} from "@/app/_library/actions";
import {
  CategoryCorrectionDialog,
  type CategoryCorrectionLabels,
} from "@/components/catalog/category-correction-dialog";
import {
  GenreCorrectionDialog,
  type GenreCorrectionLabels,
} from "@/components/catalog/genre-correction-dialog";
import { Icon } from "@/components/icon";
import {
  StoryShareDialog,
  type StoryShareLabels,
} from "@/components/story/story-share-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";

export type TitleMenuLabels = {
  menu: string;
  share: string;
  shareCopied: string;
  shareStory: string;
  hide: string;
  unhide: string;
  remove: string;
  removeHint: string;
  cancel: string;
  failed: string;
};

// Rodadas de reassistir (#91): no máximo um dos dois aparece.
export type TitleMenuRewatch = {
  start?: {
    item: string;
    title: string;
    hint: string;
    confirm: string;
    started: string;
    undo: string;
  };
  // Texto do item "Cancelar reassistida".
  cancel?: string;
};

type RoundPrevious = Extract<
  Awaited<ReturnType<typeof startRound>>,
  { ok: true }
>["value"]["previous"];

// Menu "..." do cabeçalho da tela do título (#928): compartilhar (qualquer
// pessoa), o story (só filme marcado como assistido, #957) e, para quem tem o título na biblioteca, ocultar da lista e remover
// (com confirmação). Série com tudo visto oferece "Assistir
// de novo" (#91). Marcar, desmarcar e a situação ficam nos botões do
// cabeçalho. Quem administra também corrige os gêneros (#469) e a categoria
// (#92).
export function TitleMenu({
  titleId,
  title,
  inLibrary,
  hidden,
  story,
  rewatch = {},
  genreLabels,
  categoryLabels,
  labels,
  triggerClassName,
}: {
  triggerClassName?: string;
  titleId: string;
  title: string;
  inLibrary: boolean;
  hidden: boolean;
  story?: { hasRating: boolean; labels: StoryShareLabels };
  rewatch?: TitleMenuRewatch;
  // Só para quem administra: sem isto o item de gêneros não aparece.
  genreLabels?: GenreCorrectionLabels;
  categoryLabels?: CategoryCorrectionLabels;
  labels: TitleMenuLabels;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [sharingStory, setSharingStory] = useState(false);
  const [editingGenres, setEditingGenres] = useState(false);
  const [startingRound, setStartingRound] = useState(false);
  const [editingCategory, setEditingCategory] = useState(false);

  function run(action: () => Promise<{ ok: boolean }>) {
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) toast.error(labels.failed);
        else setConfirming(false);
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  // `previous` vem do "Desfazer": devolve também a situação e a visibilidade,
  // que começar de novo muda.
  function cancel(previous?: RoundPrevious) {
    startTransition(async () => {
      try {
        const result = await cancelRound({ titleId });
        if (!result.ok) {
          toast.error(result.error.message || labels.failed);
          return;
        }
        if (previous && !(await restore(previous))) toast.error(labels.failed);
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  async function restore({ status, hidden }: RoundPrevious) {
    if (status === null) return (await removeFromLibrary({ titleId })).ok;
    // "Assistido" é automático e já volta ao cancelar a rodada.
    if (
      status !== "watched" &&
      !(await changeTitleStatus({ titleId, status })).ok
    ) {
      return false;
    }
    return !hidden || (await changeTitleHidden({ titleId, hidden })).ok;
  }

  function start(copy: NonNullable<TitleMenuRewatch["start"]>) {
    startTransition(async () => {
      try {
        const result = await startRound({ titleId });
        if (!result.ok) {
          toast.error(result.error.message || labels.failed);
          return;
        }
        setStartingRound(false);
        toast.success(copy.started, {
          action: {
            label: copy.undo,
            onClick: () => cancel(result.value.previous),
          },
        });
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success(labels.shareCopied);
      }
    } catch {
      // Compartilhar cancelado pela pessoa: nada a avisar.
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <IconButton
              aria-label={labels.menu}
              disabled={pending}
              className={triggerClassName}
            />
          }
        >
          <Icon name="ellipsisHorizontal" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={8} className="min-w-48">
          <DropdownMenuItem onClick={share}>{labels.share}</DropdownMenuItem>
          {story ? (
            <DropdownMenuItem onClick={() => setSharingStory(true)}>
              {labels.shareStory}
            </DropdownMenuItem>
          ) : null}
          {rewatch.start ? (
            <DropdownMenuItem onClick={() => setStartingRound(true)}>
              {rewatch.start.item}
            </DropdownMenuItem>
          ) : null}
          {rewatch.cancel ? (
            <DropdownMenuItem onClick={() => cancel()}>
              {rewatch.cancel}
            </DropdownMenuItem>
          ) : null}
          {genreLabels ? (
            <DropdownMenuItem onClick={() => setEditingGenres(true)}>
              {genreLabels.item}
            </DropdownMenuItem>
          ) : null}
          {categoryLabels ? (
            <DropdownMenuItem onClick={() => setEditingCategory(true)}>
              {categoryLabels.item}
            </DropdownMenuItem>
          ) : null}
          {inLibrary ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() =>
                  run(() => changeTitleHidden({ titleId, hidden: !hidden }))
                }
              >
                {hidden ? labels.unhide : labels.hide}
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setConfirming(true)}
              >
                {labels.remove}
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {story ? (
        <StoryShareDialog
          open={sharingStory}
          onOpenChange={setSharingStory}
          target={{ titleId }}
          hasRating={story.hasRating}
          labels={story.labels}
        />
      ) : null}
      {genreLabels ? (
        <GenreCorrectionDialog
          titleId={titleId}
          open={editingGenres}
          onOpenChange={setEditingGenres}
          labels={genreLabels}
        />
      ) : null}
      {categoryLabels ? (
        <CategoryCorrectionDialog
          titleId={titleId}
          open={editingCategory}
          onOpenChange={setEditingCategory}
          labels={categoryLabels}
        />
      ) : null}
      {rewatch.start ? (
        <Dialog open={startingRound} onOpenChange={setStartingRound}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{rewatch.start.title}</DialogTitle>
            </DialogHeader>
            <DialogBody>
              <DialogDescription>{rewatch.start.hint}</DialogDescription>
            </DialogBody>
            <DialogFooter layout="confirm">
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
                onClick={() => start(rewatch.start!)}
              >
                {rewatch.start.confirm}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{labels.remove}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DialogDescription>{labels.removeHint}</DialogDescription>
          </DialogBody>
          <DialogFooter layout="confirm">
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
              variant="destructive"
              className="rounded-full"
              disabled={pending}
              onClick={() => run(() => removeFromLibrary({ titleId }))}
            >
              {labels.remove}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
