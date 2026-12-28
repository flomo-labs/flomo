import type { AccountExport, ExportRecord } from "./export-data";

// Monta os arquivos da exportação (#90): um JSON com tudo e planilhas do que
// faz sentido abrir numa planilha.
export type ExportFile = { name: string; content: string };

type Column = [header: string, value: (record: ExportRecord) => unknown];

const TITLE: Column[] = [
  ["titulo", (r) => r.titulo],
  ["tipo", (r) => r.tipo],
  ["id_tmdb", (r) => r.tmdbId],
];
const EPISODE: Column[] = [
  ...TITLE,
  ["temporada", (r) => r.temporada],
  ["episodio", (r) => r.episodio],
];
const stars = (value: unknown) =>
  typeof value === "number" ? value / 2 : undefined;

const SHEETS: [name: string, dataset: string, columns: Column[]][] = [
  [
    "biblioteca.csv",
    "biblioteca",
    [
      ...TITLE,
      ["situacao", (r) => r.status],
      ["oculto", (r) => r.hidden],
      ["adicionado_em", (r) => r.createdAt],
      ["atualizado_em", (r) => r.updatedAt],
    ],
  ],
  [
    "assistidos.csv",
    "registrosAssistido",
    [
      ...EPISODE,
      ["assistido_em", (r) => r.watchedAt],
      ["precisao_da_data", (r) => r.watchedAtPrecision],
      ["origem", (r) => r.source],
      ["nota", (r) => stars(r.ratingHalfStars)],
    ],
  ],
  [
    "notas.csv",
    "notas",
    [
      ...EPISODE,
      ["nota", (r) => stars(r.halfStars)],
      ["atualizada_em", (r) => r.updatedAt],
    ],
  ],
];

function cell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = value instanceof Date ? value.toISOString() : String(value);
  // Planilha executa como fórmula o texto que começa com estes sinais.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function csv(records: ExportRecord[], columns: Column[]): string {
  const lines = [
    columns.map(([header]) => header),
    ...records.map((r) => columns.map(([, value]) => cell(value(r)))),
  ];
  // O BOM faz o Excel ler os acentos.
  return `\uFEFF${lines.map((line) => line.join(",")).join("\r\n")}\r\n`;
}

export function buildExportFiles(
  data: AccountExport,
  account: { email: string | null; generatedAt: Date },
): ExportFile[] {
  return [
    {
      name: "dados.json",
      content: JSON.stringify(
        {
          geradoEm: account.generatedAt.toISOString(),
          email: account.email,
          ...data,
        },
        null,
        2,
      ),
    },
    ...SHEETS.map(([name, dataset, columns]) => ({
      name,
      content: csv(data[dataset] ?? [], columns),
    })),
  ];
}
