// Regras de commits e de branch que a CI confere (AGENTS.md, seção Git e PRs).
// Uso na CI: node scripts/ci/regras-de-pr.mjs <base-sha> <head-sha> <ref-da-branch> <ator>
// O texto do PR (título e corpo) NÃO é checado aqui: a menção com "@" notifica no momento em
// que a descrição é salva. Esse texto é conferido antes de criar o PR, por texto-de-pr.mjs.
// Sessões na nuvem não carregam deny rules nem hooks do repositório, então só esta checagem as alcança.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const AUTOR = "Renato Montini";
const RAMOS = /^(feat|fix|docs|chore|ci|test|epic|preview)\/[a-z0-9][a-z0-9._/-]*$/;
const COMMIT = /^(feat|fix|docs|chore|ci|test|refactor|style|perf|build|revert)(\([^)\s]+\))?!?: \S.*/;
const TRAILER = /^(co-authored-by|claude-session)\s*:/im;

export function verificarRegras({ ramo, commits = [], ator = "" }) {
  if (/^dependabot(\[bot\])?$/.test(ator) || ramo.startsWith("dependabot/")) return [];
  const erros = [];

  if (!RAMOS.test(ramo)) {
    erros.push(`Branch "${ramo}" fora do padrão feat|fix|docs|chore|ci|test|epic|preview/descricao-em-kebab. Prefixos de ferramenta, como claude/, não entram.`);
  }
  for (const c of commits) {
    const id = `commit ${c.sha.slice(0, 7)} ("${c.assunto}")`;
    if (!COMMIT.test(c.assunto)) erros.push(`${id} fora do Conventional Commits (tipo(escopo): descrição, em português).`);
    if (/^wip\b/i.test(c.assunto)) erros.push(`${id} é "wip". Os commits entram na main, então cada um precisa de um propósito.`);
    if (c.autor !== AUTOR || c.committer !== AUTOR) {
      erros.push(`${id} com autor "${c.autor}" e committer "${c.committer}". O autor de todos os commits é ${AUTOR}. Configure git user.name e user.email no clone antes de commitar, sem reescrever histórico já publicado.`);
    }
    if (TRAILER.test(c.corpo)) erros.push(`${id} com trailer Co-Authored-By ou Claude-Session. Remova o trailer.`);
  }
  return erros;
}

function lerCommits(base, head) {
  const sep = "\u001e";
  const saida = execFileSync(
    "git",
    ["log", "--no-merges", `--format=%H%x1f%an%x1f%cn%x1f%s%x1f%b${sep}`, `${base}..${head}`],
    { encoding: "utf8" },
  );
  return saida
    .split(sep)
    .map((s) => s.replace(/^\n/, ""))
    .filter(Boolean)
    .map((reg) => {
      const [sha, autor, committer, assunto, corpo = ""] = reg.split("\u001f");
      return { sha, autor, committer, assunto, corpo };
    });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [base, head, ramo, ator] = process.argv.slice(2);
  const erros = verificarRegras({
    ramo,
    ator,
    commits: lerCommits(base, head),
  });
  if (erros.length > 0) {
    for (const e of erros) console.error(`::error::${e}`);
    console.error("Regras de PR violadas. Veja AGENTS.md, seção Git e PRs.");
    process.exit(1);
  }
  console.log("Regras de PR e de commits em dia.");
}
