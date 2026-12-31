"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  markEpisode,
  markMovie,
  recordEpisodeAgain,
  recordMovieAgain,
  type LibraryActionResult,
} from "./actions";
import type { WatchControlLabels } from "./watch-control";
import { watchedLabel } from "./watched-label";

// Telas que a folha dos Seguintes mostra no lugar do corpo (com "Voltar"),
// em vez de abrir diálogos por cima dela.
export type SheetSubview = "date" | "records" | "unmark";

// Controle de assistido da folha dos Seguintes. Não visto: o botão grande
// marca. Visto: o mesmo botão (verde, com a data) abre a confirmação de
// desmarcar (subtela; a regra de negócio pede confirmação, e sem registros as
// reações vão junto), e um menu "⋯" ao lado leva às outras ações (trocar a
// data, registros, ver de novo), que a folha abre como subtelas.
export function SheetWatchControl({
  kind,
  targetId,
  watched,
  labels,
  onOpen,
  onChanged,
  marking = false,
  onMarking,
}: {
  // Marcação em andamento, já mostrada como feita (a folha cresce no toque).
  marking?: boolean;
  onMarking: (value: boolean) => void;
  kind: "episode" | "movie";
  targetId: string;
  watched: { dateLabel: string; records: unknown[] } | null;
  labels: WatchControlLabels;
  onOpen: (view: SheetSubview) => void;
  onChanged: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(
    action: () => Promise<LibraryActionResult>,
    onFailure?: () => void,
  ) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) {
          onFailure?.();
          setError(result.error.message || labels.failed);
        } else onChanged();
      } catch {
        onFailure?.();
        setError(labels.failed);
      }
    });
  }

  const isEpisode = kind === "episode";
  const seen = watched ? watchedLabel(labels, watched) : null;
  const mark = () => {
    onMarking(true);
    run(
      () =>
        isEpisode
          ? markEpisode({ episodeId: targetId })
          : markMovie({ titleId: targetId }),
      () => onMarking(false),
    );
  };
  const watchAgain = () =>
    run(() =>
      isEpisode
        ? recordEpisodeAgain({ episodeId: targetId })
        : recordMovieAgain({ titleId: targetId }),
    );

  return (
    <div className="flex flex-col gap-2" inert={marking}>
      {seen ? (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            aria-label={`${seen.spoken ?? seen.text}. ${labels.unmark}`}
            title={labels.unmark}
            disabled={pending && !marking}
            onClick={() => onOpen("unmark")}
            className="min-w-0 flex-1 justify-start gap-2 border-success-text bg-success/12! px-5 text-base font-semibold text-success-text hover:bg-success/20!"
          >
            <Icon name="check" className="size-5 animate-confirm" />
            <span className="truncate">{seen.text}</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <IconButton
                  type="button"
                  aria-label={labels.history}
                  title={labels.history}
                />
              }
            >
              <Icon name="ellipsisHorizontal" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-56">
              <DropdownMenuItem onClick={() => onOpen("date")}>
                {labels.changeDate}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onOpen("records")}>
                {labels.historyOption}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={watchAgain}>
                {labels.watchAgain}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : (
        <Button
          type="button"
          size="lg"
          disabled={pending}
          onClick={mark}
          className="w-full gap-2 px-8 text-base font-bold shadow-elevation-1"
        >
          <Icon name="check" className="size-6" />
          {labels.markWatched}
        </Button>
      )}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
