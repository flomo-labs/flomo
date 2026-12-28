// Exportação dos dados da própria conta (#90, LGPD). Cada conjunto é uma
// lista de registros, sem o id da própria pessoa. O formato do arquivo fica
// fora daqui.
export type ExportRecord = Record<string, unknown>;

export type AccountExport = Record<string, ExportRecord[]>;

export interface AccountExportRepository {
  // Só alcança os dados de `userId`, que precisa ser a pessoa logada.
  collect(userId: string): Promise<AccountExport>;
}
