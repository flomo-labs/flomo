"use client";

import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { recordEpisodeAgain } from "@/app/_library/actions";
import { removeRating } from "@/app/_ratings/actions";
import { Icon } from "@/components/icon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";

export type EpisodeMenuLabels = {
  menu: string;
  watchAgain: string;
  removeRating: string;
  openTitle: string;
  failed: string;
};

const ITEM = "max-md:min-h-touch max-md:rounded-none max-md:px-4";

// Menu "..." da tela do episódio já visto (#561), no canto oposto ao voltar:
// ver de novo, remover a nota (só com nota) e abrir o título. Marcar, desmarcar
// e trocar a data ficam no botão "Assistido".
export function EpisodeMenu({
  episodeId,
  titleHref,
  hasRating,
  labels,
}: {
  episodeId: string;
  titleHref: string;
  hasRating: boolean;
  labels: EpisodeMenuLabels;
}) {
  const [pending, startTransition] = useTransition();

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
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<IconButton aria-label={labels.menu} disabled={pending} />}
      >
        <Icon name="ellipsisHorizontal" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="min-w-48">
        <DropdownMenuItem
          className={ITEM}
          onClick={() => run(() => recordEpisodeAgain({ episodeId }))}
        >
          {labels.watchAgain}
        </DropdownMenuItem>
        {hasRating ? (
          <DropdownMenuItem
            className={ITEM}
            onClick={() => run(() => removeRating({ episodeId }))}
          >
            {labels.removeRating}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem render={<Link href={titleHref} />} className={ITEM}>
          {labels.openTitle}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
