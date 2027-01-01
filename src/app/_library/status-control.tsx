"use client";

import { cn } from "cn";
import { Icon } from "@/components/icon";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogBody,
} from "@/components/ui/dialog";
import type { LibraryStatus } from "@/domain/library/values";
import {
  changeTitleHidden,
  changeTitleStatus,
  removeFromLibrary,
  type LibraryActionResult,
} from "./actions";

// Largura única para "Adicionar à biblioteca" e "Na biblioteca": o botão não
// muda de tamanho ao trocar de estado nem conforme o título da página.
const STATUS_BUTTON_WIDTH = "w-44";

export type StatusControlLabels = {
  add: string;
  inLibrary: string;
  dialogTitle: string;
  currentStatus: string;
  hide: string;
  unhide: string;
  watchLater: string;
  stopWatching: string;
  remove: string;
  removeHint: string;
  cancel: string;
  failed: string;
  // Nome de cada situação.
  status: Record<LibraryStatus, string>;
};

// Fora da biblioteca, o botão põe o título em Quero ver. Dentro, ele muda de
// aparência e abre um diálogo para ocultar, pausar, abandonar ou remover.
// Assistido não é escolhido aqui: vem de marcar o que foi visto.
export function StatusControl({
  titleId,
  status,
  hidden,
  labels,
  prominence,
}: {
  titleId: string;
  // Ausente = o título não está na biblioteca.
  status?: LibraryStatus;
  hidden: boolean;
  labels: StatusControlLabels;
  // Tela do título (#928): botão grande (`lg`). `primary` é a ação principal
  // da tela (série); `secondary` acompanha outra principal (filme).
  prominence?: "primary" | "secondary";
}) {
  // Com outra ação principal ao lado (filme), no celular só o ícone, para o
  // texto do botão principal caber (#928). O rótulo segue para leitor de tela.
  const iconOnlyOnPhone = prominence === "secondary";
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<LibraryActionResult>) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) setOpen(false);
        else setError(result.error.message || labels.failed);
      } catch {
        setError(labels.failed);
      }
    });
  }

  if (!status) {
    return (
      <div
        className={cn(
          "flex flex-col gap-1",
          prominence === "primary" && "w-full",
        )}
      >
        <Button
          type="button"
          size={prominence ? "lg" : "sm"}
          variant={prominence === "secondary" ? "secondary" : "default"}
          className={cn(
            "rounded-full",
            prominence ? "px-5" : STATUS_BUTTON_WIDTH,
            prominence && "h-14! text-base font-bold",
            iconOnlyOnPhone && "max-sm:w-14 max-sm:px-0! max-sm:pl-0!",
            prominence === "primary" && "w-full",
          )}
          disabled={pending}
          onClick={() =>
            run(() => changeTitleStatus({ titleId, status: "watchlist" }))
          }
        >
          {prominence ? (
            <Icon
              name={prominence === "primary" ? "add" : "bookmark"}
              data-icon="inline-start"
              className="size-5 max-sm:size-6"
            />
          ) : null}
          <span className={cn(iconOnlyOnPhone && "max-sm:sr-only")}>
            {labels.add}
          </span>
        </Button>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  const setStatus = (next: "paused" | "dropped") =>
    run(() => changeTitleStatus({ titleId, status: next }));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <DialogTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size={prominence ? "lg" : "sm"}
            className={cn(
              "rounded-full",
              prominence ? "px-5" : STATUS_BUTTON_WIDTH,
              prominence && "h-14! text-base font-bold",
              iconOnlyOnPhone && "max-sm:w-14 max-sm:px-0! max-sm:pl-0!",
              prominence === "primary" && "w-full",
            )}
          />
        }
      >
        {/* Marcador, não check: o check é de "assistido" (#928). */}
        <Icon
          name={prominence ? "bookmark" : "check"}
          filled={Boolean(prominence)}
          data-icon="inline-start"
          className={cn(prominence && "size-5 max-sm:size-6")}
        />
        <span className={cn(iconOnlyOnPhone && "max-sm:sr-only")}>
          {labels.inLibrary}
        </span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{labels.dialogTitle}</DialogTitle>
          <DialogDescription>
            {labels.currentStatus}: {labels.status[status]}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              disabled={pending}
              onClick={() =>
                run(() => changeTitleHidden({ titleId, hidden: !hidden }))
              }
            >
              {hidden ? labels.unhide : labels.hide}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              disabled={pending || status === "paused"}
              onClick={() => setStatus("paused")}
            >
              {labels.watchLater}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              disabled={pending || status === "dropped"}
              onClick={() => setStatus("dropped")}
            >
              {labels.stopWatching}
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="rounded-full"
              disabled={pending}
              onClick={() => run(() => removeFromLibrary({ titleId }))}
            >
              {labels.remove}
            </Button>
            <p className="text-xs text-muted-foreground">{labels.removeHint}</p>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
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
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
