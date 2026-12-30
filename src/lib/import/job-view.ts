import type { ImportCounts } from "@/domain/import/apply";
import type { ImportJobStatus, ImportSource } from "@/domain/import/values";

// Andamento de uma importação em segundo plano (#580), como a tela recebe.
export type ImportJobView = {
  batchId: string;
  status: ImportJobStatus;
  total: number;
  done: number;
  errorCode: string | null;
  source: ImportSource;
  counts: ImportCounts;
};
