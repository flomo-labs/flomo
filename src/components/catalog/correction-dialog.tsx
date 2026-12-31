import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";

export type CorrectionDialogLabels = {
  title: string;
  hint: string;
  close: string;
  loading: string;
  loadFailed: string;
  retry: string;
};

// Casca dos diálogos de correção de quem administra (gêneros e categoria):
// título, explicação e a lista, com carregando e "Tentar de novo".
export function CorrectionDialog({
  open,
  onOpenChange,
  labels,
  loading,
  loadFailed,
  onRetry,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  labels: CorrectionDialogLabels;
  loading: boolean;
  loadFailed: boolean;
  onRetry: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader closeLabel={labels.close}>
          <DialogTitle>{labels.title}</DialogTitle>
          <DialogDescription>{labels.hint}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          {loadFailed ? (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <p>{labels.loadFailed}</p>
              <Button type="button" variant="outline" onClick={onRetry}>
                {labels.retry}
              </Button>
            </div>
          ) : loading ? (
            <div className="flex justify-center py-6">
              <Spinner aria-label={labels.loading} />
            </div>
          ) : (
            children
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
