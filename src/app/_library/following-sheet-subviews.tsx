"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { MarkWatchDateInput } from "@/contracts/library";
import { formatDayValue } from "@/lib/watch-date-shortcuts";
import {
  changeWatchDate,
  removeWatchRecord,
  unmarkEpisode,
  unmarkMovie,
  type LibraryActionResult,
} from "./actions";
import type { SheetSubview } from "./following-sheet-watch";
import type { WatchControlLabels } from "./watch-control";
import { WatchRecordsContent } from "./watch-records-dialog";

// Subtelas da folha dos Seguintes (trocar a data, registros e confirmar a
// desmarcação do filme): ocupam o lugar do corpo da folha, cada uma com
// "Voltar", em vez de abrir diálogos por cima dela.
export function FollowingSheetSubview({
  view,
  kind,
  targetId,
  watched,
  today,
  releaseDate,
  labels,
  onLeave,
  onChanged,
}: {
  view: SheetSubview;
  kind: "episode" | "movie";
  // Id do episódio ou do filme.
  targetId: string;
  watched: { records: { eventId: string; dateLabel: string }[] };
  today: string;
  releaseDate: string | null;
  labels: WatchControlLabels;
  onLeave: () => void;
  onChanged: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(
    action: () => Promise<LibraryActionResult>,
    onSuccess?: () => void,
  ) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) setError(result.error.message || labels.failed);
        else {
          onSuccess?.();
          onChanged();
        }
      } catch {
        setError(labels.failed);
      }
    });
  }

  // Depois de salvar, o aviso diz qual data ficou registrada.
  const setDate = (eventId: string, when: MarkWatchDateInput) =>
    run(
      () => changeWatchDate({ eventId, when }),
      () => {
        const day =
          when.kind === "now"
            ? today
            : when.kind === "airDate"
              ? releaseDate
              : when.kind === "date"
                ? when.value
                : null;
        toast.success(
          day
            ? labels.dateSaved.replace("{date}", formatDayValue(day))
            : labels.dateRemoved,
        );
      },
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {view === "unmark" ? (
        <>
          <DialogHeader>
            <DialogTitle>{labels.unmark}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DialogDescription>{labels.unmarkConfirm}</DialogDescription>
          </DialogBody>
          <DialogFooter layout="confirm">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={onLeave}
            >
              {labels.back}
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="rounded-full"
              disabled={pending}
              onClick={() =>
                run(
                  () =>
                    kind === "episode"
                      ? unmarkEpisode({ episodeId: targetId })
                      : unmarkMovie({ titleId: targetId }),
                  onLeave,
                )
              }
            >
              {labels.unmark}
            </Button>
          </DialogFooter>
        </>
      ) : (
        <WatchRecordsContent
          records={watched.records}
          today={today}
          releaseDate={releaseDate}
          pending={pending}
          labels={labels}
          startEditing={
            view === "date" ? watched.records[0]?.eventId : undefined
          }
          leaveLabel={labels.back}
          onLeave={onLeave}
          onSetDate={setDate}
          onDelete={(eventId) => run(() => removeWatchRecord({ eventId }))}
        />
      )}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
