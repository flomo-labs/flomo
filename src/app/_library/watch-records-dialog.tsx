"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { MarkWatchDateInput } from "@/contracts/library";
import { WatchDateChoice } from "./watch-date-choice";
import type { WatchControlLabels } from "./watch-control";

type WatchRecord = { eventId: string; dateLabel: string };
type View =
  | { name: "list" }
  | { name: "edit"; eventId: string }
  | { name: "delete"; eventId: string };

// Todos os registros de um episódio ou filme visto, do mais recente ao mais
// antigo. No mesmo diálogo, o conteúdo troca para editar a data de um
// registro ou confirmar que ele será apagado, cada um com "Voltar".
export function WatchRecordsDialog({
  open,
  onOpenChange,
  records,
  today,
  releaseDate,
  pending,
  labels,
  onSetDate,
  onDelete,
  startEditing,
  onBack,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  records: WatchRecord[];
  today: string;
  // AAAA-MM-DD de lançamento ou exibição, para avisar de data anterior.
  releaseDate?: string | null;
  pending: boolean;
  labels: WatchControlLabels;
  onSetDate: (eventId: string, when: MarkWatchDateInput) => void;
  onDelete: (eventId: string) => void;
  // Abre direto na edição da data deste registro (o mais recente) e fecha
  // o diálogo ao salvar ou voltar, em vez de passar pela lista.
  startEditing?: string;
  // Diálogo de onde se chegou (as opções do botão "Assistido"): o "Voltar" da
  // lista e da troca de data volta para ele; sem isto, "Voltar" só fecha.
  onBack?: () => void;
}) {
  const [view, setView] = useState<View>(
    startEditing ? { name: "edit", eventId: startEditing } : { name: "list" },
  );

  // Fecha este diálogo e volta ao anterior (se houver).
  const leave = () => {
    onOpenChange(false);
    onBack?.();
  };
  const back = () => {
    if (startEditing) leave();
    else setView({ name: "list" });
  };
  const edit = (eventId: string) => {
    setView({ name: "edit", eventId });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next && !startEditing) setView({ name: "list" });
      }}
    >
      <DialogContent>
        {view.name === "list" ? (
          <>
            <DialogHeader>
              <DialogTitle>{labels.historyOption}</DialogTitle>
              <DialogDescription>{labels.historyHint}</DialogDescription>
            </DialogHeader>
            <ul className="flex flex-col gap-2">
              {records.map((record) => (
                <li
                  key={record.eventId}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="min-w-0 break-words">
                    {record.dateLabel}
                  </span>
                  <span className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label={labels.editRecord}
                      title={labels.editRecord}
                      disabled={pending}
                      onClick={() => edit(record.eventId)}
                    >
                      <Icon
                        name="create"
                        className="size-4 pointer-coarse:size-5"
                      />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label={labels.deleteRecord}
                      title={labels.deleteRecord}
                      disabled={pending}
                      onClick={() =>
                        setView({ name: "delete", eventId: record.eventId })
                      }
                    >
                      <Icon
                        name="trash"
                        className="size-4 pointer-coarse:size-5"
                      />
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                onClick={leave}
              >
                {onBack ? labels.back : labels.done}
              </Button>
            </DialogFooter>
          </>
        ) : view.name === "edit" ? (
          <WatchDateChoice
            title={labels.editRecord}
            today={today}
            releaseDate={releaseDate}
            pending={pending}
            labels={labels}
            cancelLabel={labels.back}
            onCancel={back}
            onChoose={(when) => {
              onSetDate(view.eventId, when);
              back();
            }}
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{labels.deleteRecord}</DialogTitle>
              <DialogDescription>
                {labels.deleteRecordConfirm}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                onClick={back}
              >
                {labels.back}
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="rounded-full"
                disabled={pending}
                onClick={() => {
                  onDelete(view.eventId);
                  back();
                }}
              >
                {labels.deleteRecord}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
