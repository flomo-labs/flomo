import type { ImportBatchRow } from "./ports";

// Situação de um serviço na lista de importação (#792), a partir dos lotes.
export type ImportServiceState =
  | { kind: "never" }
  | { kind: "running" }
  | { kind: "pending" }
  | { kind: "interrupted" }
  | { kind: "undone" }
  | { kind: "imported"; at: Date };

// `batches` vem do mais novo para o mais antigo. Lote desfeito só conta quando
// não sobra outro do mesmo serviço.
export function serviceState(
  source: string,
  batches: readonly Pick<
    ImportBatchRow,
    "id" | "source" | "status" | "createdAt"
  >[],
  pendingBatchIds: ReadonlySet<string>,
  runningSource: string | null,
): ImportServiceState {
  if (runningSource === source) return { kind: "running" };
  const own = batches.filter((b) => b.source === source);
  const kept = own.filter((b) => b.status !== "undone");
  const latest = kept[0];
  if (!latest) return { kind: own.length > 0 ? "undone" : "never" };
  if (kept.some((b) => pendingBatchIds.has(b.id))) return { kind: "pending" };
  if (latest.status !== "applied") return { kind: "interrupted" };
  return { kind: "imported", at: latest.createdAt };
}
