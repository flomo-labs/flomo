"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LocalDate } from "@/components/local-date";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogBody,
} from "@/components/ui/dialog";
import type { ImportBatchRow } from "@/domain/import/ports";
import { undoImportBatch } from "./actions";
import { ImportPendingList } from "./import-pending-list";
import { SOURCE_LABELS } from "@/components/import/import-sources";

const STATUS_LABEL: Record<ImportBatchRow["status"], string> = {
  applying: "Em andamento",
  applied: "Concluída",
  undone: "Desfeita",
  failed: "Interrompida",
};

// Histórico de importações (#224): uma linha por lote, separadas por divisor
// (sem cartão dentro do cartão da seção). Cada lote mostra as contagens, abre
// a fila de pendências e desfaz o lote inteiro.
export function ImportBatchHistory({ batches }: { batches: ImportBatchRow[] }) {
  const router = useRouter();
  const [undoing, setUndoing] = useState<ImportBatchRow | null>(null);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function undo() {
    if (!undoing) return;
    setBusy(true);
    setError(null);
    const r = await undoImportBatch({ batchId: undoing.id });
    setBusy(false);
    if (!r.ok) {
      setError(r.error.message);
      return;
    }
    setUndoing(null);
    router.refresh();
  }

  if (batches.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Você ainda não importou nada.
      </p>
    );
  }
  return (
    <>
      <ul className="flex flex-col divide-y divide-border">
        {batches.map((b) => {
          const d = new Date(b.createdAt);
          const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          const open = reviewing === b.id;
          return (
            <li key={b.id} className="flex flex-col gap-3 py-4 first:pt-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="font-medium">
                  {SOURCE_LABELS[b.source as keyof typeof SOURCE_LABELS] ??
                    b.source}{" "}
                  <span className="text-sm font-normal text-muted-foreground">
                    · <LocalDate value={day} />
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {STATUS_LABEL[b.status]}
                </p>
              </div>
              <p className="text-sm text-muted-foreground">
                {b.importedCount} importados · {b.mergedCount} já existiam ·{" "}
                {b.ignoredCount} ignorados · {b.unmatchedCount} para revisar
              </p>
              <div className="flex flex-wrap gap-2">
                {b.unmatchedCount > 0 && b.status !== "undone" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    aria-expanded={open}
                    onClick={() => setReviewing(open ? null : b.id)}
                  >
                    {open ? "Fechar revisão" : "Revisar pendências"}
                  </Button>
                ) : null}
                {b.status !== "undone" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setError(null);
                      setUndoing(b);
                    }}
                  >
                    Desfazer importação
                  </Button>
                ) : null}
              </div>
              {open ? (
                <ImportPendingList
                  batchId={b.id}
                  onChange={() => router.refresh()}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
      <Dialog
        open={undoing !== null}
        onOpenChange={(next) => {
          if (!next && !busy) setUndoing(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Desfazer esta importação?</DialogTitle>
            <DialogDescription>
              Removemos só o que esta importação adicionou
              {undoing ? ` (${undoing.importedCount} itens)` : ""}. O que você
              já tinha no Flomo, ou marcou depois, continua como está.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
          </DialogBody>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setUndoing(null)}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => void undo()}
            >
              {busy ? "Desfazendo..." : "Desfazer importação"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
