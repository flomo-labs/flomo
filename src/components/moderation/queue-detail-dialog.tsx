"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogBody,
} from "@/components/ui/dialog";

// Detalhe de uma linha das filas da moderação (#852): o diálogo que abre ao
// tocar na linha da tabela, com o conteúdo completo e as ações. Quem usa
// decide o que entra em `children` e em `actions`; fechar é sempre possível.
export function QueueDetailDialog({
  open,
  onClose,
  title,
  description,
  closeLabel,
  actions,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  closeLabel: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? (
            <DialogDescription>{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        <DialogBody>
          <div className="flex flex-col gap-3 text-sm">{children}</div>
        </DialogBody>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            {closeLabel}
          </DialogClose>
          {actions}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
