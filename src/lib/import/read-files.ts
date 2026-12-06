import { unzip } from "fflate";
import {
  baseName,
  classifyJson,
  WANTED_FILES,
  type ImportTexts,
} from "./detect";

// Lê os arquivos escolhidos pela pessoa no navegador (#224): .zip (abre e
// guarda só os arquivos que os parsers usam), .csv ou .json soltos. Nada sai
// do navegador; o texto é entregue a `detectImport`.

// Limites para não travar a aba: arquivo escolhido e cada arquivo dentro do zip.
export const MAX_FILE_BYTES = 150 * 1024 * 1024;
export const MAX_ENTRY_BYTES = 200 * 1024 * 1024;

const wanted = new Set<string>(WANTED_FILES);

export class ImportFileTooLargeError extends Error {
  constructor() {
    super("Arquivo grande demais.");
    this.name = "ImportFileTooLargeError";
  }
}

function unzipWanted(data: Uint8Array): Promise<Record<string, Uint8Array>> {
  return new Promise((resolve, reject) => {
    unzip(
      data,
      {
        // Só descompacta o que interessa; `likes/`, comentários, perfil e
        // dados de terceiros nem chegam a ser lidos.
        filter: (file) => {
          if (!wanted.has(baseName(file.name))) return false;
          if (file.originalSize > MAX_ENTRY_BYTES) {
            throw new ImportFileTooLargeError();
          }
          return true;
        },
      },
      (error, files) => (error ? reject(error) : resolve(files)),
    );
  });
}

// Zip dentro de zip (ex.: o oficial do TV Time) é aberto uma vez a mais.
async function collectZip(
  data: Uint8Array,
  into: Map<string, string>,
  depth = 0,
): Promise<void> {
  const decoder = new TextDecoder("utf-8");
  const files = await unzipWanted(data);
  for (const [path, bytes] of Object.entries(files)) {
    const name = baseName(path);
    if (!into.has(name)) into.set(name, decoder.decode(bytes));
  }
  if (depth >= 1) return;
  // Procura zips internos só quando nada útil apareceu no primeiro nível.
  if (into.size === 0) {
    const inner = await new Promise<Record<string, Uint8Array>>(
      (resolve, reject) =>
        unzip(
          data,
          {
            filter: (f) => {
              if (!baseName(f.name).endsWith(".zip")) return false;
              if (f.originalSize > MAX_ENTRY_BYTES) {
                throw new ImportFileTooLargeError();
              }
              return true;
            },
          },
          (error, files) => (error ? reject(error) : resolve(files)),
        ),
    );
    for (const bytes of Object.values(inner)) {
      await collectZip(bytes, into, depth + 1);
    }
  }
}

export async function readImportFiles(
  files: readonly File[],
): Promise<ImportTexts> {
  const texts = new Map<string, string>();
  for (const file of files) {
    if (file.size > MAX_FILE_BYTES) throw new ImportFileTooLargeError();
    const name = file.name.toLowerCase();
    if (name.endsWith(".zip")) {
      await collectZip(new Uint8Array(await file.arrayBuffer()), texts);
    } else if (wanted.has(baseName(name))) {
      texts.set(baseName(name), await file.text());
    } else if (name.endsWith(".json")) {
      for (const [key, text] of Object.entries(
        classifyJson(await file.text()),
      )) {
        if (!texts.has(key)) texts.set(key, text);
      }
    }
  }
  return Object.fromEntries(texts);
}
