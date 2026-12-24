import { SettingsRow, SettingsRows } from "@/components/settings-rows";

export type ChannelSettingsRow = {
  key: string;
  label: string;
  hint: string;
  // Um conteúdo por coluna, na ordem de `columns`.
  cells: React.ReactNode[];
};

// Linhas de ajuste com uma coluna por canal (no app, e-mail). O cabeçalho é só
// visual: cada controle ou texto da célula leva o canal no próprio nome.
export function ChannelSettingsRows({
  columns,
  rows,
}: {
  columns: string[];
  rows: ChannelSettingsRow[];
}) {
  return (
    <div className="flex flex-col gap-2">
      <div
        aria-hidden
        className="flex justify-end gap-3 text-xs font-medium text-muted-foreground"
      >
        {columns.map((column) => (
          <span key={column} className="w-14 text-center">
            {column}
          </span>
        ))}
      </div>
      <SettingsRows className="border-t border-border pt-3">
        {rows.map(({ key, label, hint, cells }) => (
          <SettingsRow key={key} className="flex-nowrap">
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="font-medium">{label}</p>
              <p className="text-xs text-muted-foreground">{hint}</p>
            </div>
            {cells.map((cell, index) => (
              <div key={columns[index]} className="flex w-14 justify-center">
                {cell}
              </div>
            ))}
          </SettingsRow>
        ))}
      </SettingsRows>
    </div>
  );
}

// Célula sem controle: o texto visível, com o que o leitor de tela precisa.
export function ChannelCellText({
  text,
  spoken,
}: {
  text: string;
  spoken: string;
}) {
  return (
    <span className="text-sm text-muted-foreground">
      <span aria-hidden>{text}</span>
      <span className="sr-only">{spoken}</span>
    </span>
  );
}
