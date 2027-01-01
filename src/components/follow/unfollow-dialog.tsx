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
import { Spinner } from "@/components/ui/spinner";
import { fillName, type FollowToggleLabels } from "./use-follow-toggle";

// Confirmação de "Deixar de seguir" (perfil e listas), para ninguém desfazer o
// vínculo por engano. Só vale para quem já segue (`accepted`): cancelar um
// pedido pendente age direto. Quem usa guarda o estado (`useFollowToggle`).
export function UnfollowDialog({
  name,
  open,
  onOpenChange,
  pending,
  onConfirm,
  labels,
}: {
  // Nome para o título e a descrição.
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  onConfirm: () => void;
  labels: FollowToggleLabels;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {fillName(labels.unfollowConfirmTitle, name)}
          </DialogTitle>
        </DialogHeader>
        <DialogBody>
          <DialogDescription>
            {fillName(labels.unfollowConfirmDescription, name)}
          </DialogDescription>
        </DialogBody>
        <DialogFooter layout="confirm">
          <DialogClose render={<Button variant="outline" />}>
            {labels.unfollowCancel}
          </DialogClose>
          <Button variant="destructive" disabled={pending} onClick={onConfirm}>
            {pending ? <Spinner /> : null}
            {labels.unfollowConfirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
