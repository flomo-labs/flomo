"use client";

import { useState } from "react";
import { ContactInfo } from "@/components/contact-info";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import { FeedbackFields } from "./feedback-fields";
import { useFeedbackDraft } from "./use-feedback-draft";

// Botão "Enviar feedback" (#646): o mesmo formulário do cartão, num diálogo,
// com a nota opcional.
export function FeedbackButton({
  featureKey,
  featureName,
}: {
  featureKey: string;
  featureName: string;
}) {
  const [open, setOpen] = useState(false);
  const draft = useFeedbackDraft(featureKey, "button", () => setOpen(false));
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!draft.pending) setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            aria-label={`Enviar feedback sobre ${featureName}`}
          />
        }
      >
        Enviar feedback
      </DialogTrigger>
      <DialogContent>
        <DialogHeader closeLabel="Fechar">
          <DialogTitle>Feedback</DialogTitle>
          <DialogDescription>
            Sobre {featureName}. Para relatar um erro, escreva para{" "}
            <ContactInfo />.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <FeedbackFields featureKey={featureKey} draft={draft} />
        </DialogBody>
        <DialogFooter layout="bar">
          <DialogClose render={<Button variant="outline" />}>
            Cancelar
          </DialogClose>
          <Button
            disabled={!draft.canSend || draft.pending}
            onClick={draft.send}
          >
            Enviar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
