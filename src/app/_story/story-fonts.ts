import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const FONTS = [
  ["Inter", "inter-500.ttf", 500],
  ["Inter", "inter-600.ttf", 600],
  ["Inter", "inter-700.ttf", 700],
  ["Inter", "inter-800.ttf", 800],
  ["Archivo Expanded", "archivo-expanded-800.ttf", 800],
] as const;

function loadFonts() {
  return Promise.all(
    FONTS.map(async ([name, file, weight]) => ({
      name,
      weight,
      style: "normal" as const,
      data: await readFile(join(process.cwd(), "src/app/_story/fonts", file)),
    })),
  );
}

// Lidas uma vez por instância do servidor.
let fonts: ReturnType<typeof loadFonts> | undefined;

export const storyFonts = () => (fonts ??= loadFonts());
