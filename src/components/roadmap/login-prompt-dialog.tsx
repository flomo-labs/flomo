"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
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
import type { IdeaLabels } from "./labels";

// Visitante que tenta votar ou sugerir: aviso com Entrar, que volta para
// /em-breve depois do login (#266).
export function LoginPromptDialog({
  reason,
  onClose,
  loginHref,
  labels,
}: {
  reason: "vote" | "suggest" | null;
  onClose: () => void;
  loginHref: string;
  labels: IdeaLabels;
}) {
  return (
    <Dialog open={reason !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {reason === "suggest"
              ? labels.login.suggestTitle
              : labels.login.voteTitle}
          </DialogTitle>
        </DialogHeader>
        <DialogBody>
          <DialogDescription>{labels.login.description}</DialogDescription>
        </DialogBody>
        <DialogFooter layout="confirm">
          <DialogClose
            render={
              <button className={buttonVariants({ variant: "outline" })} />
            }
          >
            {labels.login.dismiss}
          </DialogClose>
          <Link href={loginHref} className={buttonVariants()}>
            {labels.login.action}
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
