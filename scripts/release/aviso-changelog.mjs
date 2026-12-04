// Aviso de changelog em PR. Uso: node scripts/release/aviso-changelog.mjs <base-sha> <titulo> <branch>
import { execFileSync } from "node:child_process";
import { needsChangelogWarning } from "./changelog.mjs";

const [base, title, headRef] = process.argv.slice(2);
const files = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], {
  encoding: "utf8",
})
  .split("\n")
  .filter(Boolean);

if (needsChangelogWarning({ files, title, headRef })) {
  console.log(
    "::warning title=CHANGELOG.md::Este PR altera src/ mas não altera o CHANGELOG.md. " +
      'Se a mudança é visível ao usuário, adicione a linha em "Não lançado"; ' +
      'se não, escreva "sem mudança no changelog" na descrição (docs/versionamento.md).',
  );
}
