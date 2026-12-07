import type { ImportItem } from "@/contracts/import";
import { detectBingersFiles, parseBingers } from "@/domain/import/bingers";
import { parseLetterboxd } from "@/domain/import/letterboxd";
import { parseSuiteTv } from "@/domain/import/suitetv";
import { parseTvTimeExtension } from "@/domain/import/tvtime-extension";
import { parseTvTimeFormat3 } from "@/domain/import/tvtime-format3";
import { parseTvTimeOfficial } from "@/domain/import/tvtime-official";

// Detecção do formato pelo conteúdo do arquivo (#224). Recebe o texto dos
// arquivos úteis (nome sem pasta, em minúsculas) e devolve a origem, o formato
// e os itens normalizados. Roda no navegador: o arquivo bruto nunca sai de lá.

export type ImportSourceId = "tvtime" | "letterboxd" | "suitetv" | "bingers";

// Mesmo nome gravado no lote (`fileFormat`) e usado no histórico.
export type ImportFormat =
  | "tvtime_gdpr"
  | "tvtime_json3"
  | "tvtime_json2"
  | "letterboxd"
  | "suitetv"
  | "bingers";

export type ImportTexts = Readonly<Record<string, string>>;

// Nomes que cada parser lê; todo o resto do arquivo é descartado sem ler.
export const WANTED_FILES = [
  "tracking-prod-records-v2.csv",
  "tracking-prod-records.csv",
  "shows.json",
  "series.json",
  "movies.json",
  "shows.ndjson",
  "movies.ndjson",
  "activity_history.csv",
  "watched.csv",
  "diary.csv",
  "ratings.csv",
  "watchlist.csv",
  "library.csv",
  "watches.csv",
] as const;

export type ImportErrorKind = "unknown_format" | "empty" | "invalid";

export class ImportDetectError extends Error {
  constructor(
    readonly kind: ImportErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "ImportDetectError";
  }
}

export type DetectedImport = {
  source: ImportSourceId;
  format: ImportFormat;
  items: ImportItem[];
  // Quantos itens o arquivo trazia e foram descartados por falta de dados.
  skipped: number;
};

// JSON da extensão com nome desconhecido: separa série de filme pelo conteúdo
// (série tem `seasons`). Devolve os nomes que os parsers esperam.
export function classifyJson(text: string): Record<string, string> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return {};
  }
  const out: Record<string, string> = {};
  const put = (list: unknown) => {
    if (!Array.isArray(list) || list.length === 0) return;
    const first = list[0] as Record<string, unknown> | null;
    const isSeries =
      typeof first === "object" && first !== null && "seasons" in first;
    out[isSeries ? "series.json" : "movies.json"] = JSON.stringify(list);
  };
  if (Array.isArray(data)) {
    put(data);
  } else if (typeof data === "object" && data !== null) {
    const obj = data as Record<string, unknown>;
    put(obj.series ?? obj.shows);
    put(obj.movies);
  }
  return out;
}

export function baseName(path: string): string {
  const name = path.split(/[\\/]/).pop() ?? path;
  return name.toLowerCase();
}

function has(texts: ImportTexts, ...names: string[]): boolean {
  return names.some((n) => texts[n] !== undefined);
}

export function detectImport(texts: ImportTexts, now: Date): DetectedImport {
  let found: DetectedImport | null = null;
  try {
    found = parseKnown(texts, now);
  } catch (error) {
    throw new ImportDetectError(
      "invalid",
      error instanceof Error ? error.message : "Arquivo inválido.",
    );
  }
  if (!found) {
    throw new ImportDetectError(
      "unknown_format",
      "Não reconhecemos esse arquivo.",
    );
  }
  if (found.items.length === 0) {
    throw new ImportDetectError(
      "empty",
      "O arquivo não tem nada para importar.",
    );
  }
  return found;
}

function isBingersRatings(text: string): boolean {
  const first = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0];
  return first.includes("favorite_character");
}

function skippedOf(stats: Record<string, number>): number {
  return Object.values(stats).reduce((a, b) => a + b, 0);
}

function parseKnown(texts: ImportTexts, now: Date): DetectedImport | null {
  // Bingers primeiro: reconhece pelas colunas, porque `ratings.csv` também é
  // nome de arquivo do Letterboxd.
  const bingers = detectBingersFiles(texts);
  if (bingers) {
    const r = parseBingers({ ...bingers, now });
    return {
      source: "bingers",
      format: "bingers",
      items: r.items,
      skipped: skippedOf(r.stats),
    };
  }
  // Só as notas do Bingers, sem biblioteca nem vistos: não é Letterboxd.
  if (Object.values(texts).some(isBingersRatings)) return null;
  if (has(texts, "shows.ndjson", "movies.ndjson")) {
    const r = parseSuiteTv({
      showsNdjson: texts["shows.ndjson"],
      moviesNdjson: texts["movies.ndjson"],
      now,
    });
    return {
      source: "suitetv",
      format: "suitetv",
      items: r.items,
      skipped: skippedOf(r.stats),
    };
  }
  if (has(texts, "tracking-prod-records-v2.csv", "tracking-prod-records.csv")) {
    const r = parseTvTimeOfficial({
      trackingV2Csv: texts["tracking-prod-records-v2.csv"],
      trackingCsv: texts["tracking-prod-records.csv"],
      now,
    });
    return {
      source: "tvtime",
      format: "tvtime_gdpr",
      items: r.items,
      skipped: skippedOf(r.stats),
    };
  }
  if (has(texts, "watched.csv", "diary.csv", "ratings.csv", "watchlist.csv")) {
    const r = parseLetterboxd({
      watchedCsv: texts["watched.csv"],
      diaryCsv: texts["diary.csv"],
      ratingsCsv: texts["ratings.csv"],
      watchlistCsv: texts["watchlist.csv"],
      now,
    });
    return {
      source: "letterboxd",
      format: "letterboxd",
      items: r.items,
      skipped: skippedOf(r.stats),
    };
  }
  if (has(texts, "shows.json", "series.json", "movies.json")) {
    const seriesJson = texts["shows.json"] ?? texts["series.json"];
    const moviesJson = texts["movies.json"];
    // `activity_history.csv` só existe na ferramenta de terceiros (formato 3).
    if (has(texts, "activity_history.csv")) {
      const r = parseTvTimeFormat3({
        showsJson: seriesJson,
        moviesJson,
        activityCsv: texts["activity_history.csv"],
        now,
      });
      return {
        source: "tvtime",
        format: "tvtime_json3",
        items: r.items,
        skipped: skippedOf(r.stats),
      };
    }
    const r = parseTvTimeExtension({ seriesJson, moviesJson, now });
    return {
      source: "tvtime",
      format: "tvtime_json2",
      items: r.items,
      skipped: skippedOf(r.stats),
    };
  }
  return null;
}
