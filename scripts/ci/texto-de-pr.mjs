// Confere o texto de um PR (título e corpo) ANTES de criá-lo ou editá-lo.
// Uso: node scripts/ci/texto-de-pr.mjs "<título>" <arquivo-com-o-corpo>
// Roda antes porque a menção com "@" notifica a pessoa assim que a descrição é salva,
// e corrigir depois obriga o agente a trabalhar de novo. Por isso não é checagem de CI.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Texto de PR é impessoal, como se o dono tivesse escrito e revisado: nunca se dirige a ele
// nem pede que aceite ou decida. O bloco de atribuição do Hearth (que cita o nome) fica fora.
const VOZ = [
  /\bpara (o )?Renato\b/i,
  /\baceit(e|ar|em)\b[^.\n]{0,20}\bou n[aã]o\b/i,
  /\bdiga se (quer|prefere|concorda)\b/i,
  /\bpara voc[eê] (decidir|aceitar|avaliar)\b/i,
  /\bse voc[eê] (quiser|preferir)\b/i,
];
// "@" colado numa palavra, fora de trecho de código e de e-mail (nome@dominio não conta).
const ARROBA = /(^|[^\w`])@[A-Za-z0-9][\w-]*/;

const semCodigo = (texto) =>
  texto.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");

const semAtribuicao = (texto) =>
  texto
    .split("\n")
    .filter((l) => !/^<!-- claude-projects-attribution/.test(l) && !/^_Requested by /.test(l))
    .join("\n");

export function verificarTexto({ titulo, corpo = "" }) {
  const prosa = semCodigo(`${titulo}\n${semAtribuicao(corpo)}`);
  const erros = [];
  if (ARROBA.test(prosa)) {
    erros.push('Menção com "@" no texto. Isso notifica uma pessoa real no GitHub assim que a descrição é salva. Escreva sem o "@" ou use crases em nome de pacote.');
  }
  if (VOZ.some((r) => r.test(prosa))) {
    erros.push('Texto se dirige ao dono ou pede que ele aceite ou decida ("para o Renato aceitar", "diga se quer"). Escreva de forma impessoal, como se ele tivesse escrito e revisado, e leve a dúvida ao coordenador na thread.');
  }
  if (/;/.test(prosa)) {
    erros.push('Ponto e vírgula no texto. O texto do projeto evita ";" para não parecer gerado por IA.');
  }
  return erros;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [titulo, arquivo] = process.argv.slice(2);
  if (!titulo || !arquivo) {
    console.error('Uso: node scripts/ci/texto-de-pr.mjs "<título>" <arquivo-com-o-corpo>');
    process.exit(2);
  }
  const erros = verificarTexto({ titulo, corpo: readFileSync(arquivo, "utf8") });
  if (erros.length > 0) {
    for (const e of erros) console.error(`- ${e}`);
    process.exit(1);
  }
  console.log("Texto do PR em dia.");
}
