"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { changeTitleHidden, removeFromLibrary } from "@/app/_library/actions";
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

// Menu "..." do cabeçalho da tela do título (#928): compartilhar (qualquer
// pessoa), o story (só filme marcado como assistido, #957) e, para quem tem o título na biblioteca, ocultar da lista e remover
// (com confirmação). Marcar, desmarcar e a situação ficam nos botões do
// cabeçalho. Quem administra também corrige os gêneros (#469).
export function TitleMenu({
  titleId,
  title,
  inLibrary,
  hidden,
  story,
  genreLabels,
  labels,
}: {
  titleId: string;
  title: string;
  inLibrary: boolean;
  hidden: boolean;
  story?: { hasRating: boolean; labels: StoryShareLabels };
  // Só para quem administra: sem isto o item de gêneros não aparece.
  genreLabels?: GenreCorrectionLabels;
  labels: TitleMenuLabels;
}) {
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [sharingStory, setSharingStory] = useState(false);
  const [editingGenres, setEditingGenres] = useState(false);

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
          render={<IconButton aria-label={labels.menu} disabled={pending} />}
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
          {genreLabels ? (
            <DropdownMenuItem onClick={() => setEditingGenres(true)}>
              {genreLabels.item}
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
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{labels.remove}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DialogDescription>{labels.removeHint}</DialogDescription>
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
