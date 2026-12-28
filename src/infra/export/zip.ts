import { strToU8, zipSync } from "fflate";
import type { ExportFile } from "@/domain/account/export-files";

export function zipFiles(files: ExportFile[]): Uint8Array<ArrayBuffer> {
  return zipSync(
    Object.fromEntries(files.map((f) => [f.name, strToU8(f.content)])),
  );
}
