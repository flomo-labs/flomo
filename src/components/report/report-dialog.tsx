"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { reportContent } from "@/app/_report/actions";
import {
  isRestricted,
  toastActionError,
} from "@/components/moderation/restriction-feedback";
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
import { FormField } from "@/components/ui/form-field";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  REPORT_DETAILS_MAX_LENGTH,
  REPORT_REASONS,
  type ReportReason,
  type ReportTargetType,
} from "@/contracts/report";

export type ReportLabels = {
  // Texto do botão/item e nome acessível (com `{name}`).
  label: string;
  aria: string;
  // Título do diálogo (com `{name}`) e explicação curta.
  title: string;
  // O que está sendo denunciado, com {name}.
  subject: string;
  description: string;
  // Motivos da lista fixa.
  reasons: Record<ReportReason, string>;
  reasonsLabel: string;
  detailsLabel: string;
  detailsHint: string;
  submit: string;
  cancel: string;
  // Avisos. A mesma mensagem vale para alvo inexistente, bloqueio e perfil
  // privado: a resposta não revela nada disso.
  sent: string;
  rateLimited: string;
  failed: string;
  loginRequired: string;
};

const fill = (text: string, name: string) =>
  text.replaceAll("{name}", () => name);

// Diálogo de denúncia (#796, parte da moderação #89): motivo da lista fixa,
// texto livre opcional e envio ao servidor. Controlado por quem o usa (botão do
// comentário ou item do menu do perfil), porque o menu desmonta ao fechar.
export function ReportDialog({
  open,
  onOpenChange,
  targetType,
  targetId,
  name,
  labels,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetType: ReportTargetType;
  targetId: string;
  name: string;
  labels: ReportLabels;
}) {
  const router = useRouter();
  const baseId = useId();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [pending, startTransition] = useTransition();

  function reset() {
    setReason(null);
    setDetails("");
  }

  function handleOpenChange(next: boolean) {
    if (pending) return;
    if (!next) reset();
    onOpenChange(next);
  }

  function submit() {
    if (pending || !reason) return;
    startTransition(async () => {
      try {
        const result = await reportContent({
          targetType,
          targetId,
          reason,
          details,
        });
        if (result.ok) {
          toast.success(labels.sent);
          reset();
          onOpenChange(false);
          return;
        }
        switch (result.error.code) {
          case "UNAUTHENTICATED":
            toast.error(labels.loginRequired);
            onOpenChange(false);
            router.push("/entrar");
            return;
          case "RATE_LIMITED":
            toast.error(labels.rateLimited);
            return;
          default:
            if (isRestricted(result.error)) {
              toastActionError(result.error, labels.failed, router);
            } else {
              toast.error(labels.failed);
            }
        }
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{labels.title}</DialogTitle>
          <DialogDescription>
            {fill(labels.subject, name)} {labels.description}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <RadioGroup
            aria-label={labels.reasonsLabel}
            value={reason ?? ""}
            onValueChange={(value) => setReason(value as ReportReason)}
            disabled={pending}
          >
            {REPORT_REASONS.map((value) => {
              const id = `${baseId}-${value}`;
              return (
                <div key={value} className="flex items-center gap-3">
                  <RadioGroupItem id={id} value={value} />
                  <Label
                    htmlFor={id}
                    className="flex-1 cursor-pointer font-normal"
                  >
                    {labels.reasons[value]}
                  </Label>
                </div>
              );
            })}
          </RadioGroup>
          <FormField
            id={`${baseId}-details`}
            label={labels.detailsLabel}
            hint={labels.detailsHint}
          >
            {(control) => (
              <Textarea
                {...control}
                value={details}
                maxLength={REPORT_DETAILS_MAX_LENGTH}
                disabled={pending}
                onChange={(e) => setDetails(e.target.value)}
              />
            )}
          </FormField>
        </DialogBody>
        <DialogFooter layout="bar">
          <DialogClose render={<Button variant="outline" disabled={pending} />}>
            {labels.cancel}
          </DialogClose>
          <Button disabled={pending || !reason} onClick={submit}>
            {pending ? <Spinner /> : null}
            {labels.submit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
