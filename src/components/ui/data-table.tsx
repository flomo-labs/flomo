"use client";

import { cn } from "cn";
import { useId, useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { Card } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";

// Tabela de dados do Flomo (#849), para as listas da administração. Em `md`
// para cima é um `table` semântico dentro de um cartão; abaixo disso cada
// linha vira um cartão empilhado (HIG: sem rolagem horizontal, alvos de 44px).
// A ordenação é no navegador (as listas são pequenas): o cabeçalho ordenável é
// um botão com `aria-sort` que alterna crescente, decrescente e ordem original.

export type SortValue = string | number | null | undefined;

export type DataTableColumn<T> = {
  id: string;
  header: React.ReactNode;
  // Conteúdo da célula (e do valor no cartão do celular).
  cell: (row: T) => React.ReactNode;
  // Presente = a coluna é ordenável por este valor.
  sortValue?: (row: T) => SortValue;
  // Coluna que vira o título do cartão no celular (padrão: a primeira).
  primary?: boolean;
  className?: string;
};

export type SortState = { id: string; direction: "asc" | "desc" } | null;

const collator = new Intl.Collator("pt-BR", {
  numeric: true,
  sensitivity: "base",
});

function compare(a: SortValue, b: SortValue): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return collator.compare(String(a), String(b));
}

// Vazio (null/undefined/"") vai sempre para o fim, nos dois sentidos.
export function sortRows<T>(
  rows: readonly T[],
  columns: readonly DataTableColumn<T>[],
  sort: SortState,
): T[] {
  const column = sort ? columns.find((c) => c.id === sort.id) : undefined;
  if (!sort || !column?.sortValue) return [...rows];
  const value = column.sortValue;
  const sign = sort.direction === "asc" ? 1 : -1;
  const isEmpty = (v: SortValue) => v === null || v === undefined || v === "";
  return rows
    .map((row, index) => ({ row, index, key: value(row) }))
    .sort((x, y) => {
      const xe = isEmpty(x.key);
      const ye = isEmpty(y.key);
      if (xe || ye) return xe === ye ? x.index - y.index : xe ? 1 : -1;
      return sign * compare(x.key, y.key) || x.index - y.index;
    })
    .map((item) => item.row);
}

// asc -> desc -> original; outra coluna começa em asc.
export function nextSort(current: SortState, id: string): SortState {
  if (!current || current.id !== id) return { id, direction: "asc" };
  return current.direction === "asc" ? { id, direction: "desc" } : null;
}

export function useSortedRows<T>(
  rows: readonly T[],
  columns: readonly DataTableColumn<T>[],
) {
  const [sort, setSort] = useState<SortState>(null);
  const sorted = useMemo(
    () => sortRows(rows, columns, sort),
    [rows, columns, sort],
  );
  return {
    sorted,
    sort,
    toggleSort: (id: string) => setSort((s) => nextSort(s, id)),
  };
}

function ariaSort(sort: SortState, id: string) {
  if (sort?.id !== id) return "none" as const;
  return sort.direction === "asc"
    ? ("ascending" as const)
    : ("descending" as const);
}

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  caption,
  actions,
  actionsHeader = "Ações",
  mobileActionsInTitle = false,
  collapsibleDetails,
  onRowClick,
  rowLabel,
  empty = "Nada por aqui ainda.",
  className,
}: {
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  getRowKey: (row: T) => string;
  // Nome da tabela para leitores de tela (não aparece).
  caption: string;
  // Célula de ações (botões, menu) no fim da linha e do cartão.
  actions?: (row: T) => React.ReactNode;
  actionsHeader?: string;
  // No celular, as ações ficam na linha do título do cartão (ao lado do nome),
  // em vez de no rodapé. Para ação única e curta (ex.: Remover).
  mobileActionsInTitle?: boolean;
  // No celular, as colunas de detalhe ficam atrás de um chevron no cartão
  // (recolhidas de início). Passe o texto do botão ("Mostrar/Ocultar" + nome).
  collapsibleDetails?: {
    show: (row: T) => string;
    hide: (row: T) => string;
  };
  // Linha clicável (abre diálogo/painel de detalhe). O acesso por teclado é
  // um botão no título da linha; as ações não disparam o clique da linha.
  onRowClick?: (row: T) => void;
  // Nome acessível do botão da linha clicável.
  rowLabel?: (row: T) => string;
  empty?: React.ReactNode;
  className?: string;
}) {
  const { sorted, sort, toggleSort } = useSortedRows(rows, columns);

  if (rows.length === 0) {
    return (
      <Card
        variant="raised"
        padding="lg"
        className={cn("text-center text-sm text-muted-foreground", className)}
      >
        {empty}
      </Card>
    );
  }

  const primary = columns.find((c) => c.primary) ?? columns[0];
  const details = columns.filter((c) => c !== primary);

  const rowButton = (row: T, content: React.ReactNode) =>
    onRowClick ? (
      <button
        type="button"
        onClick={() => onRowClick(row)}
        aria-label={rowLabel?.(row)}
        className="-mx-2 -my-1 min-h-touch rounded-field px-2 py-1 text-left font-medium hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none md:min-h-0"
      >
        {content}
      </button>
    ) : (
      content
    );

  return (
    <div className={className}>
      <Card padding="none" className="hidden overflow-hidden md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="border-b border-border text-xs text-muted-foreground">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.id}
                  scope="col"
                  aria-sort={
                    column.sortValue ? ariaSort(sort, column.id) : undefined
                  }
                  className={cn("px-4 py-3 font-medium", column.className)}
                >
                  {column.sortValue ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(column.id)}
                      className="-mx-2 inline-flex items-center gap-1 rounded-field px-2 py-1 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      {column.header}
                      <Icon
                        name="arrowUp"
                        aria-hidden
                        className={cn(
                          "size-3.5 transition-transform duration-fast",
                          sort?.id === column.id
                            ? sort.direction === "desc" && "rotate-180"
                            : "opacity-0",
                        )}
                      />
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              ))}
              {actions ? (
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  <span className="sr-only">{actionsHeader}</span>
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sorted.map((row) => (
              <tr
                key={getRowKey(row)}
                className={onRowClick ? "hover:bg-muted/30" : undefined}
              >
                {columns.map((column) => (
                  <td
                    key={column.id}
                    className={cn("px-4 py-3 align-middle", column.className)}
                  >
                    {column === primary
                      ? rowButton(row, column.cell(row))
                      : column.cell(row)}
                  </td>
                ))}
                {actions ? (
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {actions(row)}
                    </div>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <ul aria-label={caption} className="flex flex-col gap-3 md:hidden">
        {sorted.map((row) => (
          <li key={getRowKey(row)}>
            <MobileCard
              row={row}
              primary={primary}
              details={details}
              actions={actions}
              actionsInTitle={mobileActionsInTitle}
              collapsible={collapsibleDetails}
              rowButton={rowButton}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function MobileCard<T>({
  row,
  primary,
  details,
  actions,
  actionsInTitle,
  collapsible,
  rowButton,
}: {
  row: T;
  primary: DataTableColumn<T>;
  details: DataTableColumn<T>[];
  actions?: (row: T) => React.ReactNode;
  actionsInTitle: boolean;
  collapsible?: { show: (row: T) => string; hide: (row: T) => string };
  rowButton: (row: T, content: React.ReactNode) => React.ReactNode;
}) {
  const [open, setOpen] = useState(!collapsible);
  const detailsId = useId();
  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 text-base font-medium">
          {rowButton(row, primary.cell(row))}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {actions && actionsInTitle ? (
            <div className="flex items-center gap-2 [&>*]:min-h-touch">
              {actions(row)}
            </div>
          ) : null}
          {collapsible ? (
            <IconButton
              size="sm"
              aria-expanded={open}
              aria-controls={detailsId}
              aria-label={open ? collapsible.hide(row) : collapsible.show(row)}
              onClick={() => setOpen((v) => !v)}
            >
              <Icon
                name="chevronDown"
                aria-hidden
                className={cn(
                  "transition-transform duration-fast",
                  open && "rotate-180",
                )}
              />
            </IconButton>
          ) : null}
        </div>
      </div>
      {details.length > 0 && open ? (
        <dl id={detailsId} className="flex flex-col gap-2 text-sm">
          {details.map((column) => (
            <div
              key={column.id}
              className="flex items-baseline justify-between gap-3"
            >
              <dt className="text-muted-foreground">{column.header}</dt>
              <dd className="min-w-0 text-right">{column.cell(row)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {actions && !actionsInTitle ? (
        <div className="flex flex-wrap items-center justify-end gap-2 [&>*]:min-h-touch">
          {actions(row)}
        </div>
      ) : null}
    </Card>
  );
}
