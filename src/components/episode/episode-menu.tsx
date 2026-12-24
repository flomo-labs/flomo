"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { removeRating } from "@/app/_ratings/actions";
import { Icon } from "@/components/icon";
import {
  StoryShareDialog,
  type StoryShareLabels,
} from "@/components/story/story-share-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";

export type EpisodeMenuLabels = {
  menu: string;
  removeRating: string;
  shareStory: string;
  openTitle: string;
  failed: string;
};

// Menu "..." da tela do episódio (#561), no canto oposto ao voltar, visto ou
// não: compartilhar o story (só visto, #957), remover a nota (só com nota) e
// abrir o título. Marcar, desmarcar, ver de
// novo e trocar a data ficam no botão de marcar/"Assistido".
export function EpisodeMenu({
  episodeId,
  titleHref,
  hasRating,
  story,
  labels,
}: {
  episodeId: string;
  titleHref: string;
  hasRating: boolean;
  // Presente só no episódio visto.
  story?: StoryShareLabels;
  labels: EpisodeMenuLabels;
}) {
  const [pending, startTransition] = useTransition();
  const [sharingStory, setSharingStory] = useState(false);

  function run(action: () => Promise<{ ok: boolean }>) {
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) toast.error(labels.failed);
      } catch {
        toast.error(labels.failed);
      }
    });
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
          {story ? (
            <DropdownMenuItem onClick={() => setSharingStory(true)}>
              {labels.shareStory}
            </DropdownMenuItem>
          ) : null}
          {hasRating ? (
            <DropdownMenuItem
              onClick={() => run(() => removeRating({ episodeId }))}
            >
              {labels.removeRating}
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem render={<Link href={titleHref} />}>
            {labels.openTitle}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {story ? (
        <StoryShareDialog
          open={sharingStory}
          onOpenChange={setSharingStory}
          target={{ episodeId }}
          hasRating={hasRating}
          labels={story}
        />
      ) : null}
    </>
  );
}
