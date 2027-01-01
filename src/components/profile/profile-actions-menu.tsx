"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { block, unblock } from "@/app/_block/actions";
import { mute, unmute } from "@/app/_mute/actions";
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
  DialogBody,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import { Spinner } from "@/components/ui/spinner";
import {
  ReportDialog,
  type ReportLabels,
} from "@/components/report/report-dialog";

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
  mute: string;
  unmute: string;
  // Avisos ({name}).
  muted: string;
  unmuted: string;
  report: ReportLabels;
};

const fill = (text: string, name: string) =>
  text.replaceAll("{name}", () => name);

// Botão "…" no canto do cartão do perfil de outra pessoa, com Silenciar (ou
// Deixar de silenciar), Bloquear (ou Desbloquear) e Denunciar. Silenciar age
// direto, porque desfaz pelo mesmo menu. Bloquear pede confirmação num diálogo (fora do
// menu, que desmonta ao fechar); desbloquear age direto, porque não tira nada
// de ninguém. Denunciar abre o diálogo de denúncia (#796). Depois de bloquear ou desbloquear a tela
// é atualizada pelo servidor. Nunca aparece no perfil próprio.
export function ProfileActionsMenu({
  profileId,
  name,
  blocked,
  muted,
  labels,
}: {
  profileId: string;
  // Nome para os avisos e nomes acessíveis.
  name: string;
  blocked: boolean;
  muted: boolean;
  labels: ProfileActionsMenuLabels;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(
    action: (input: {
      profileId: string;
    }) => ReturnType<typeof block | typeof mute>,
    success: string,
  ) {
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
          {/* Com a pessoa bloqueada não há o que silenciar, só desfazer. */}
          {blocked && !muted ? null : (
            <DropdownMenuItem
              onClick={() =>
                muted ? run(unmute, labels.unmuted) : run(mute, labels.muted)
              }
            >
              {muted ? labels.unmute : labels.mute}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onClick={() =>
              blocked ? run(unblock, labels.unblocked) : setOpen(true)
            }
          >
            {blocked ? labels.unblock : labels.block}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setReportOpen(true)}>
            {labels.report.label}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ReportDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        targetType="profile"
        targetId={profileId}
        name={name}
        labels={labels.report}
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{fill(labels.confirmTitle, name)}</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DialogDescription>
              {fill(labels.confirmDescription, name)}
            </DialogDescription>
          </DialogBody>
          <DialogFooter layout="confirm">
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
