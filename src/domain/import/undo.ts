import type { ImportBatchRow, ImportRepository } from "./ports";

// Prazo para desfazer um lote (#644), contado da data da importação. Vencido,
// o lote não se desfaz mais e o material do desfazer (`import_changes`) é
// apagado. O histórico importado fica.
export const IMPORT_UNDO_DAYS = 90;

const DAY_MS = 24 * 60 * 60 * 1000;
const PERIOD_MS = IMPORT_UNDO_DAYS * DAY_MS;
// O prazo vale até o fim do dia, no fuso de Brasília (sem horário de verão).
const BRASILIA_OFFSET_MS = 3 * 60 * 60 * 1000;

function startOfDay(value: Date): number {
  const local = value.getTime() - BRASILIA_OFFSET_MS;
  return Math.floor(local / DAY_MS) * DAY_MS + BRASILIA_OFFSET_MS;
}

export type ImportHistoryRow = ImportBatchRow & {
  undoUntil: Date;
  undoExpired: boolean;
};

// Último instante em que o lote ainda se desfaz.
export function undoUntil(createdAt: Date): Date {
  return new Date(startOfDay(createdAt) + PERIOD_MS + DAY_MS - 1);
}

export function undoExpired(createdAt: Date, now: Date): boolean {
  return now.getTime() > undoUntil(createdAt).getTime();
}

export function toHistoryRow(
  batch: ImportBatchRow,
  now: Date,
): ImportHistoryRow {
  return {
    ...batch,
    undoUntil: undoUntil(batch.createdAt),
    undoExpired: undoExpired(batch.createdAt, now),
  };
}

export async function purgeExpiredUndo(
  imports: ImportRepository,
  userId: string,
  now: Date,
): Promise<void> {
  await imports.purgeUndoData(userId, new Date(startOfDay(now) - PERIOD_MS));
}
