"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { block, unblock } from "@/app/_block/actions";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import { Spinner } from "@/components/ui/spinner";
import type { ReportLabels } from "@/components/report/report-link";
import { contactEmail } from "@/content/legal";
import { buildReportMailto, fillReportTemplate } from "@/lib/report-mailto";

export type ProfileActionsMenuLabels = {
  // Nome acessível do botão "…" ({name}).
  menuAria: string;
  block: string;
  unblock: string;
  // Diálogo de confirmação ({name}).
  confirmTitle: string;
  confirmDescription: string;
  confirm: string;
  cancel: string;
  // Avisos ({name}).
  blocked: string;
  unblocked: string;
  failed: string;
  report: ReportLabels;
};

const fill = (text: string, name: string) =>
  text.replaceAll("{name}", () => name);

// Botão "…" no canto do cartão do perfil de outra pessoa, com Bloquear (ou
// Desbloquear) e Denunciar. Bloquear pede confirmação num diálogo (fora do
// menu, que desmonta ao fechar); desbloquear age direto, porque não tira nada
// de ninguém. Denunciar abre o e-mail de contato já preenchido (#483), com o
// endereço da página lido no clique. Depois de bloquear ou desbloquear a tela
// é atualizada pelo servidor. Nunca aparece no perfil próprio.
export function ProfileActionsMenu({
  profileId,
  name,
  handle,
  blocked,
  labels,
}: {
  profileId: string;
  // Nome para os avisos e nomes acessíveis.
  name: string;
  handle: string;
  blocked: boolean;
  labels: ProfileActionsMenuLabels;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(action: typeof block | typeof unblock, success: string) {
    if (pending) return;
    startTransition(async () => {
      try {
        const result = await action({ profileId });
        if (!result.ok) {
          if (result.error.code === "UNAUTHENTICATED") {
            router.push("/entrar");
            return;
          }
          toast.error(result.error.message || labels.failed);
          return;
        }
        setOpen(false);
        toast.success(fill(success, name));
        router.refresh();
      } catch {
        toast.error(labels.failed);
      }
    });
  }

  function report() {
    const body = fillReportTemplate(labels.report.body, {
      handle,
      url: window.location.href,
    });
    window.location.assign(
      buildReportMailto(contactEmail, labels.report.subject, body),
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <IconButton
              aria-label={fill(labels.menuAria, name)}
              title={fill(labels.menuAria, name)}
              className="shrink-0"
            />
          }
        >
          <Icon name="ellipsisHorizontal" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-44">
          <DropdownMenuItem
            onClick={() =>
              blocked ? run(unblock, labels.unblocked) : setOpen(true)
            }
            className="pointer-coarse:min-h-touch"
          >
            {blocked ? labels.unblock : labels.block}
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={report}
            className="pointer-coarse:min-h-touch"
          >
            <Icon name="flag" />
            {fillReportTemplate(labels.report.label, { name })}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{fill(labels.confirmTitle, name)}</DialogTitle>
            <DialogDescription>
              {fill(labels.confirmDescription, name)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              {labels.cancel}
            </DialogClose>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => run(block, labels.blocked)}
            >
              {pending ? <Spinner /> : null}
              {labels.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
