"use client";

import type { NoticeEmailItem } from "@/app/_notice-emails/queries";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fill, type AdminLabels } from "./labels";

// Confirmação do envio a todos: o e-mail não volta depois de sair.
export function SendNoticeDialog({
  item,
  onClose,
  onConfirm,
  labels,
}: {
  item: NoticeEmailItem | null;
  onClose: () => void;
  onConfirm: (item: NoticeEmailItem) => void;
  labels: AdminLabels;
}) {
  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{labels.noticeConfirmTitle}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <DialogDescription>
            {item
              ? fill(labels.noticeConfirmDescription, {
                  name: item.title,
                  count: item.pending,
                })
              : ""}
          </DialogDescription>
        </DialogBody>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            {labels.noticeCancel}
          </DialogClose>
          <Button onClick={() => item && onConfirm(item)}>
            {labels.noticeConfirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
