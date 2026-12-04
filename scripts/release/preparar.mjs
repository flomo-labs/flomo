// Lê package.json e CHANGELOG.md e escreve as notas da release em um arquivo.
// Uso: node scripts/release/preparar.mjs <arquivo-de-notas> [tag-a-verificar]
// Imprime a versão em stdout. Com a tag, falha se ela não bater com o package.json.
import { readFileSync, writeFileSync } from "node:fs";
import {
  checkTagMatchesVersion,
  isOfficialVersion,
  releaseNotes,
} from "./changelog.mjs";

const [notesFile, tag] = process.argv.slice(2);
if (!notesFile) {
  console.error("Uso: preparar.mjs <arquivo-de-notas> [tag]");
  process.exit(2);
}

try {
  const { version } = JSON.parse(readFileSync("package.json", "utf8"));
  if (!isOfficialVersion(version)) {
    throw new Error(`Versão "${version}" do package.json não é X.Y.Z.`);
  }
  if (tag) checkTagMatchesVersion(tag, version);
  writeFileSync(
    notesFile,
    releaseNotes(readFileSync("CHANGELOG.md", "utf8"), version),
  );
  console.log(version);
} catch (error) {
  console.error(`::error::${error.message}`);
  process.exit(1);
}
