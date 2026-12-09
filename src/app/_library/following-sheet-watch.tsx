"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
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
  unmarkEpisode,
  unmarkMovie,
  type LibraryActionResult,
} from "./actions";
import type { WatchControlLabels } from "./watch-control";

// Telas que a folha dos Seguintes mostra no lugar do corpo (com "Voltar"),
// em vez de abrir diálogos por cima dela.
export type SheetSubview = "date" | "records" | "unmark";

// Controle de assistido da folha dos Seguintes. Não visto: o botão grande
// marca. Visto: o mesmo botão (verde, com a data) desmarca ao tocar, e um menu
// "⋯" ao lado leva às outras ações (trocar a data, registros, ver de novo),
// que a folha abre como subtelas. No filme, desmarcar apaga dados e passa
// antes por uma subtela de confirmação.
export function SheetWatchControl({
  kind,
  targetId,
  watched,
  labels,
  onOpen,
  onChanged,
}: {
  kind: "episode" | "movie";
  targetId: string;
  watched: { dateLabel: string } | null;
  labels: WatchControlLabels;
  onOpen: (view: SheetSubview) => void;
  onChanged: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<LibraryActionResult>) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) setError(result.error.message || labels.failed);
        else onChanged();
      } catch {
        setError(labels.failed);
      }
    });
  }

  const isEpisode = kind === "episode";
  const mark = () =>
    run(() =>
      isEpisode
        ? markEpisode({ episodeId: targetId })
        : markMovie({ titleId: targetId }),
    );
  const unmark = () =>
    run(() =>
      isEpisode
        ? unmarkEpisode({ episodeId: targetId })
        : unmarkMovie({ titleId: targetId }),
    );
  const watchAgain = () =>
    run(() =>
      isEpisode
        ? recordEpisodeAgain({ episodeId: targetId })
        : recordMovieAgain({ titleId: targetId }),
    );

  return (
    <div className="flex flex-col gap-2">
      {watched ? (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            aria-label={`${labels.watched} · ${watched.dateLabel}. ${labels.unmark}`}
            title={labels.unmark}
            disabled={pending}
            onClick={isEpisode ? unmark : () => onOpen("unmark")}
            className="h-14 min-w-0 flex-1 justify-start gap-2 border-success-text bg-success/12! px-5 text-base font-semibold text-success-text hover:bg-success/20!"
          >
            <Icon name="check" className="size-5 animate-confirm" />
            <span className="truncate">
              {labels.watched} · {watched.dateLabel}
            </span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  aria-label={labels.history}
                  title={labels.history}
                  className="size-14 shrink-0 rounded-full"
                />
              }
            >
              <Icon name="ellipsisHorizontal" className="size-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-56">
              <DropdownMenuItem
                onClick={() => onOpen("date")}
                className="pointer-coarse:min-h-touch"
              >
                {labels.changeDate}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onOpen("records")}
                className="pointer-coarse:min-h-touch"
              >
                {labels.historyOption}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={watchAgain}
                className="pointer-coarse:min-h-touch"
              >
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
          className="h-14 w-full gap-2 px-8 text-base font-bold shadow-elevation-1"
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
