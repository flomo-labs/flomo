"use client";

import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import type { ImportPendingRow as PendingData } from "@/domain/import/ports";
import { ImportPendingRow } from "@/components/import/import-pending-row";
import {
  listImportPending,
  resolveImportPending,
  resolveImportPendingGroup,
  searchImportCatalog,
} from "./actions";

const ERRORS: Record<string, string> = {
  RATE_LIMITED: "Muitas ações seguidas. Espere alguns segundos.",
  PENDING_RESOLVED: "Este item já foi resolvido.",
  NOT_FOUND: "O catálogo não conhece esse título. Escolha outro ou ignore.",
  UNAUTHENTICATED: "Sua sessão expirou. Entre de novo.",
};

// Os episódios pendentes da mesma série do arquivo viram uma linha só.
function shownItems(items: PendingData[]) {
  const out: { pending: PendingData; count: number }[] = [];
  const bySeries = new Map<string, { pending: PendingData; count: number }>();
  for (const p of items) {
    if (p.kind !== "episode") {
      out.push({ pending: p, count: 1 });
      continue;
    }
    const seen = bySeries.get(p.rawTitle);
    if (seen) seen.count += 1;
    else {
      const entry = { pending: p, count: 1 };
      bySeries.set(p.rawTitle, entry);
      out.push(entry);
    }
  }
  return out;
}

// Fila de pendências de um lote (#224). Cada ação vale na hora; o item some e
// o resultado é anunciado ao leitor de tela.
export function ImportPendingList({
  batchId,
  onChange,
}: {
  batchId: string;
  // Avisa quando a fila muda (para atualizar as contagens do histórico).
  onChange?: () => void;
}) {
  const [items, setItems] = useState<PendingData[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    void listImportPending(batchId).then((r) => {
      if (!alive) return;
      if (r.ok) setItems(r.value);
      else setError(ERRORS[r.error.code] ?? r.error.message);
    });
    return () => {
      alive = false;
    };
  }, [batchId]);

  async function resolve(
    pending: PendingData,
    action: "confirm" | "confirm_other" | "ignore",
    ref?: {
      mediaType: PendingData["candidates"][number]["ref"]["mediaType"];
      externalId: string;
    },
  ) {
    setBusyId(pending.id);
    setError(null);
    // Episódio vale pela série inteira do arquivo (todos os dela juntos).
    const group = pending.kind === "episode";
    const r = group
      ? await resolveImportPendingGroup({
          id: pending.id,
          action: action === "ignore" ? "ignore" : "confirm_other",
          ref,
        })
      : await resolveImportPending({ id: pending.id, action, ref });
    setBusyId(null);
    if (!r.ok) {
      setError(ERRORS[r.error.code] ?? r.error.message);
      return;
    }
    setItems((list) =>
      (list ?? []).filter((p) =>
        group
          ? !(p.kind === "episode" && p.rawTitle === pending.rawTitle)
          : p.id !== pending.id,
      ),
    );
    setNotice(
      action !== "ignore"
        ? `${pending.rawTitle}: importado.`
        : `${pending.rawTitle}: ignorado.`,
    );
    onChange?.();
  }

  async function search(pending: PendingData, query: string) {
    setError(null);
    const r = await searchImportCatalog({ id: pending.id, query });
    if (!r.ok) {
      setError(ERRORS[r.error.code] ?? r.error.message);
      return null;
    }
    return r.value;
  }

  if (items === null && !error) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner /> Carregando pendências...
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <p role="status" className="sr-only">
        {notice}
      </p>
      {items && items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma pendência. Tudo resolvido.
        </p>
      ) : null}
      {items && items.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border">
          {shownItems(items).map(({ pending: p, count }) => (
            <ImportPendingRow
              key={p.id}
              pending={p}
              count={count}
              busy={busyId !== null}
              onConfirm={(ref, other) =>
                void resolve(p, other ? "confirm_other" : "confirm", ref)
              }
              onSearch={(q) => search(p, q)}
              onIgnore={() => void resolve(p, "ignore")}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
