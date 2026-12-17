"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogBody,
} from "@/components/ui/dialog";
import type { WhatsNewEntry } from "@/content/whats-new";
import { WhatsNewItem } from "./whats-new-item";

type Props = {
  entry: WhatsNewEntry;
  // Abre sozinho (primeira entrada depois da atualização).
  defaultOpen?: boolean;
  // Chamado ao fechar por qualquer caminho (botão, "x", Esc, fundo ou arrastar).
  onClose?: () => void;
  // Botão que abre o diálogo (ponto fixo em Configurações); o foco volta a ele.
  triggerLabel?: string;
};

// Diálogo "O que há de novo" (#230): o `Dialog` padrão (bottom sheet no
// celular, centralizado no desktop) com a lista da versão. Serve ao abrir
// sozinho e ao reabrir pelo gatilho; quem decide o que fazer ao fechar (gravar
// a versão como vista ou não) é quem passa `onClose`.
export function WhatsNewDialog({
  entry,
  defaultOpen = false,
  onClose,
  triggerLabel,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) onClose?.();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {triggerLabel ? (
        <DialogTrigger render={<Button variant="outline" size="sm" />}>
          {triggerLabel}
        </DialogTrigger>
      ) : null}
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>O que há de novo</DialogTitle>
          <DialogDescription>Versão {entry.version}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <ul className="flex flex-col gap-4">
            {entry.items.map((item) => (
              <WhatsNewItem key={item.id} item={item} />
            ))}
          </ul>
        </DialogBody>
        <DialogFooter>
          <Button className="rounded-full" onClick={() => onOpenChange(false)}>
            Entendi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
