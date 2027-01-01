"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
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

// Conteúdo da lista de registros (do mais recente ao mais antigo) de um
// episódio ou filme visto. A mesma área troca para editar a data de um
// registro ou confirmar que ele será apagado, cada um com "Voltar". Fica dentro
// de um `DialogContent` (`WatchRecordsDialog`) ou como subtela de outra folha
// (a folha dos Seguintes); quem usa decide o que `onLeave` faz.
export function WatchRecordsContent({
  records,
  today,
  releaseDate,
  pending,
  labels,
  onSetDate,
  onDelete,
  startEditing,
  leaveLabel,
  onLeave,
}: {
  records: WatchRecord[];
  today: string;
  // AAAA-MM-DD de lançamento ou exibição, para avisar de data anterior.
  releaseDate?: string | null;
  pending: boolean;
  labels: WatchControlLabels;
  onSetDate: (eventId: string, when: MarkWatchDateInput) => void;
  onDelete: (eventId: string) => void;
  // Abre direto na edição da data deste registro (o mais recente) e sai ao
  // salvar ou voltar, em vez de passar pela lista.
  startEditing?: string;
  // Texto do botão que sai da lista ("Voltar" ou "Concluir").
  leaveLabel: string;
  // Sai desta área (fecha o diálogo ou volta à folha).
  onLeave: () => void;
}) {
  const [view, setView] = useState<View>(
    startEditing ? { name: "edit", eventId: startEditing } : { name: "list" },
  );

  const back = () => {
    if (startEditing) onLeave();
    else setView({ name: "list" });
  };
  const edit = (eventId: string) => {
    setView({ name: "edit", eventId });
  };

  return view.name === "list" ? (
    <>
      <DialogHeader>
        <DialogTitle>{labels.historyOption}</DialogTitle>
        <DialogDescription>{labels.historyHint}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <ul className="flex flex-col gap-2">
          {records.map((record) => (
            <li
              key={record.eventId}
              className="flex items-center justify-between gap-2"
            >
              <span className="min-w-0 break-words">{record.dateLabel}</span>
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
                  <Icon name="trash" className="size-4 pointer-coarse:size-5" />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      </DialogBody>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          className="rounded-full"
          onClick={onLeave}
        >
          {leaveLabel}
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
      </DialogHeader>
      <DialogBody>
        <DialogDescription>{labels.deleteRecordConfirm}</DialogDescription>
      </DialogBody>
      <DialogFooter layout="confirm">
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
  );
}

// Todos os registros num diálogo próprio (tela do episódio e do filme).
export function WatchRecordsDialog({
  open,
  onOpenChange,
  startEditing,
  onBack,
  ...content
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  records: WatchRecord[];
  today: string;
  releaseDate?: string | null;
  pending: boolean;
  labels: WatchControlLabels;
  onSetDate: (eventId: string, when: MarkWatchDateInput) => void;
  onDelete: (eventId: string) => void;
  startEditing?: string;
  // Diálogo de onde se chegou (as opções do botão "Assistido"): o "Voltar" da
  // lista e da troca de data volta para ele; sem isto, "Voltar" só fecha.
  onBack?: () => void;
}) {
  // Fecha este diálogo e volta ao anterior (se houver).
  const leave = () => {
    onOpenChange(false);
    onBack?.();
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <WatchRecordsContent
          {...content}
          startEditing={startEditing}
          leaveLabel={onBack ? content.labels.back : content.labels.done}
          onLeave={leave}
        />
      </DialogContent>
    </Dialog>
  );
}
