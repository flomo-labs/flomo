// Regras de PR e de commits que nunca podem ser violadas (AGENTS.md, seção Git e PRs).
// Uso na CI: node scripts/ci/regras-de-pr.mjs <base-sha> <head-sha> <ref-da-branch> <ator>
// Título e corpo do PR chegam pelas variáveis PR_TITLE e PR_BODY (nunca interpolados no YAML).
// Sessões na nuvem não carregam deny rules nem hooks do repositório, então só esta checagem as alcança.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const AUTOR = "Renato Montini";
const RAMOS = /^(feat|fix|docs|chore|ci|test|epic|preview)\/[a-z0-9][a-z0-9._/-]*$/;
const COMMIT = /^(feat|fix|docs|chore|ci|test|refactor|style|perf|build|revert)(\([^)\s]+\))?!?: \S.*/;
const TRAILER = /^(co-authored-by|claude-session)\s*:/im;
const TITULO = /\(#\d+\)$/;
// "@" colado numa palavra, fora de trecho de código e de e-mail (nome@dominio não conta).
const ARROBA = /(^|[^\w`])@[A-Za-z0-9][\w-]*/;

const semCodigo = (texto) =>
  texto.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");

// Texto de PR é impessoal, como se o dono tivesse escrito e revisado: nunca se dirige a ele
// nem pede que aceite ou decida. O bloco de atribuição do Hearth (que cita o nome) fica fora.
const VOZ = [
  /\bpara (o )?Renato\b/i,
  /\baceit(e|ar|em)\b[^.\n]{0,20}\bou n[aã]o\b/i,
  /\bdiga se (quer|prefere|concorda)\b/i,
  /\bpara voc[eê] (decidir|aceitar|avaliar)\b/i,
  /\bse voc[eê] (quiser|preferir)\b/i,
];
const semAtribuicao = (texto) =>
  texto
    .split("\n")
    .filter((l) => !/^<!-- claude-projects-attribution/.test(l) && !/^_Requested by /.test(l))
    .join("\n");

export function avisosDeTexto({ titulo, corpo = "" }) {
  const texto = semCodigo(`${titulo}\n${semAtribuicao(corpo)}`);
  return /;/.test(texto)
    ? ['Ponto e vírgula no título ou no corpo do PR. O texto do projeto evita ";" para não parecer gerado por IA.']
    : [];
}

export function verificarRegras({ titulo, corpo = "", ramo, commits = [], ator = "" }) {
  if (/^dependabot(\[bot\])?$/.test(ator) || ramo.startsWith("dependabot/")) return [];
  const erros = [];

  if (!TITULO.test(titulo.trim())) {
    erros.push(`Título do PR sem o número da issue no fim, como "(#123)": "${titulo}". O número liga o PR à issue no quadro.`);
  }
  if (!RAMOS.test(ramo)) {
    erros.push(`Branch "${ramo}" fora do padrão feat|fix|docs|chore|ci|test|epic|preview/descricao-em-kebab. Prefixos de ferramenta, como claude/, não entram.`);
  }
  const prosa = semCodigo(`${titulo}\n${semAtribuicao(corpo)}`);
  if (VOZ.some((r) => r.test(prosa))) {
    erros.push('Texto do PR se dirige ao dono ou pede que ele aceite ou decida ("para o Renato aceitar", "diga se quer"). Escreva de forma impessoal, como se ele tivesse escrito e revisado, e leve a dúvida ao coordenador na thread.');
  }
  const textos = [["título do PR", titulo], ["corpo do PR", corpo]];
  for (const c of commits) textos.push([`commit ${c.sha.slice(0, 7)}`, `${c.assunto}\n${c.corpo}`]);
  for (const [onde, texto] of textos) {
    if (ARROBA.test(semCodigo(texto))) {
      erros.push(`Menção com "@" em ${onde}. Isso notifica uma pessoa real no GitHub. Escreva sem o "@" ou use crases em nomes de pacote.`);
    }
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
    titulo: process.env.PR_TITLE ?? "",
    corpo: process.env.PR_BODY ?? "",
    ramo,
    ator,
    commits: lerCommits(base, head),
  });
  for (const a of avisosDeTexto({ titulo: process.env.PR_TITLE ?? "", corpo: process.env.PR_BODY ?? "" })) {
    console.log(`::warning::${a}`);
  }
  if (erros.length > 0) {
    for (const e of erros) console.error(`::error::${e}`);
    console.error("Regras de PR violadas. Veja AGENTS.md, seção Git e PRs.");
    process.exit(1);
  }
  console.log("Regras de PR e de commits em dia.");
}
