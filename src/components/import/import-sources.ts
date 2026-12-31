import type { ImportFormat, ImportSourceId } from "@/lib/import/detect";

// Textos da tela de importação (#224): de onde vem cada arquivo e como obtê-lo.
export const SOURCE_LABELS: Record<ImportSourceId, string> = {
  tvtime: "TV Time",
  letterboxd: "Letterboxd",
  suitetv: "Suite TV",
  bingers: "Bingers",
};

// Serviços na ordem da lista. Um serviço novo entra em `SOURCE_LABELS` e em
// `SOURCE_GUIDES` (o TypeScript cobra os dois) e ganha linha e tela próprias.
export const SERVICE_IDS = Object.keys(SOURCE_LABELS) as ImportSourceId[];

export function parseService(value: string): ImportSourceId | null {
  return SERVICE_IDS.find((id) => id === value) ?? null;
}

export const FORMAT_LABELS: Record<ImportFormat, string> = {
  tvtime_gdpr: "TV Time (exportação oficial)",
  tvtime_json3: "TV Time (JSON com notas)",
  tvtime_json2: "TV Time (JSON da extensão)",
  letterboxd: "Letterboxd",
  suitetv: "Suite TV (exportar meus dados)",
  bingers: "Bingers (exportar meus dados)",
};

export type SourceGuide = {
  intro: string;
  steps: string[];
  accepts: string[];
  link?: { href: string; label: string };
  // Aviso do que o Flomo não lê do arquivo.
  privacy?: string;
};

export const SOURCE_GUIDES: Record<ImportSourceId, SourceGuide> = {
  tvtime: {
    intro: "Séries e filmes que você marcou como vistos ou quer ver.",
    steps: [
      "Peça a exportação dos seus dados ao TV Time (o arquivo .zip oficial) ou gere o JSON com uma extensão de navegador para o TV Time.",
      "Escolha o arquivo aqui, sem abrir nem descompactar.",
    ],
    accepts: [
      "Exportação oficial do TV Time (.zip)",
      "JSON da extensão TV Time Out (movies e series)",
      "Arquivos de outra ferramenta (shows.json, movies.json, activity_history.csv)",
    ],
  },
  letterboxd: {
    intro: "Só filmes: vistos, diário, notas e lista para ver.",
    steps: [
      "No Letterboxd, abra Configurações, depois Dados, e exporte seus dados.",
      "Escolha o arquivo .zip aqui, ou os CSVs soltos.",
    ],
    accepts: [
      "Exportação do Letterboxd (.zip)",
      "watched.csv, diary.csv, ratings.csv e watchlist.csv",
    ],
    link: {
      href: "https://letterboxd.com/settings/data/",
      label: "Abrir a exportação do Letterboxd",
    },
  },
  suitetv: {
    intro: "Séries e filmes que você viu, parou ou quer ver.",
    steps: [
      "No Suite TV, abra Perfil, escolha Exportar meus dados e toque em Preparar minha exportação. Ele gera um arquivo .zip.",
      "Escolha o arquivo .zip aqui, sem abrir nem descompactar.",
    ],
    accepts: ["Exportação do Suite TV (.zip)", "shows.ndjson e movies.ndjson"],
    privacy:
      "O Flomo não lê o seu perfil, os comentários nem as imagens do arquivo.",
  },
  bingers: {
    intro: "Séries e filmes que você viu, parou ou quer ver, com as notas.",
    steps: [
      "No Bingers, abra a tela Exportar meus dados e gere o arquivo .zip.",
      "Escolha o arquivo .zip aqui, ou os CSVs soltos (library.csv, watches.csv e ratings.csv).",
    ],
    accepts: [
      "Exportação do Bingers (.zip)",
      "library.csv, watches.csv e ratings.csv",
    ],
    privacy:
      "O Flomo não lê as listas, os favoritos, as emoções nem os itens ocultos do arquivo.",
  },
};
