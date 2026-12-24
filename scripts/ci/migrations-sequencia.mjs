// Valida a sequência das migrations do Drizzle (pasta drizzle/).
// Uso: node scripts/ci/migrations-sequencia.mjs
// Falha com número duplicado, buraco na sequência, entrada do journal fora de
// ordem ou sem arquivo (e o inverso) e snapshot que não encadeia com o anterior.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Até esta migration o histórico já tinha snapshots sem encadeamento e datas
// fora de ordem (renumerações antigas), e nunca se reescreve migration
// aplicada. As checagens de datas e de snapshots valem só depois dela.
export const ULTIMA_COM_EXCECOES = 83;

const NOME = /^(\d{4})_[\w-]+\.sql$/;

// journal: conteúdo do _journal.json. sqls: nomes dos .sql de drizzle/.
// snapshots: { [numero]: { id, prevId } } dos arquivos NNNN_snapshot.json.
export function verificarMigrations({ journal, sqls, snapshots }) {
  const erros = [];
  const entradas = journal.entries ?? [];

  const numerosSql = [];
  for (const arquivo of sqls) {
    const m = NOME.exec(arquivo);
    if (!m) {
      erros.push(`Nome de migration fora do padrão NNNN_nome.sql: ${arquivo}`);
      continue;
    }
    numerosSql.push(Number(m[1]));
  }
  const vistos = new Set();
  for (const n of numerosSql) {
    if (vistos.has(n)) {
      erros.push(`Número de migration duplicado: ${String(n).padStart(4, "0")}`);
    }
    vistos.add(n);
  }
  const ordenados = [...vistos].sort((a, b) => a - b);
  ordenados.forEach((n, i) => {
    if (n !== i) {
      erros.push(
        `Buraco na sequência: esperava ${String(i).padStart(4, "0")} e achou ${String(n).padStart(4, "0")}`,
      );
    }
  });

  const tagsJournal = new Set(entradas.map((e) => e.tag));
  entradas.forEach((e, i) => {
    if (e.idx !== i) {
      erros.push(`Journal: entrada ${e.tag} tem idx ${e.idx}, esperado ${i}`);
    }
    if (!e.tag.startsWith(String(i).padStart(4, "0") + "_")) {
      erros.push(`Journal fora de ordem: posição ${i} tem ${e.tag}`);
    }
    if (!sqls.includes(`${e.tag}.sql`)) {
      erros.push(`Journal aponta para ${e.tag}, que não tem arquivo .sql`);
    }
    if (i > ULTIMA_COM_EXCECOES && e.when <= entradas[i - 1].when) {
      erros.push(`Journal: data de ${e.tag} não é maior que a da anterior`);
    }
  });
  for (const arquivo of sqls) {
    if (NOME.test(arquivo) && !tagsJournal.has(arquivo.replace(/\.sql$/, ""))) {
      erros.push(`${arquivo} não está no journal`);
    }
  }

  entradas.forEach((e, i) => {
    if (i < ULTIMA_COM_EXCECOES) return;
    const atual = snapshots[i];
    const rotulo = String(i).padStart(4, "0");
    if (!atual) {
      erros.push(`Falta o snapshot ${rotulo}_snapshot.json`);
      return;
    }
    const anterior = snapshots[i - 1];
    if (i > ULTIMA_COM_EXCECOES && anterior && atual.prevId !== anterior.id) {
      erros.push(
        `Snapshot ${rotulo} não encadeia com o anterior: prevId ${atual.prevId} difere do id ${anterior.id}`,
      );
    }
  });

  return erros;
}

function carregar(pasta) {
  const journal = JSON.parse(
    readFileSync(join(pasta, "meta", "_journal.json"), "utf8"),
  );
  const sqls = readdirSync(pasta).filter((f) => f.endsWith(".sql"));
  const snapshots = {};
  for (const f of readdirSync(join(pasta, "meta"))) {
    const m = /^(\d{4})_snapshot\.json$/.exec(f);
    if (!m) continue;
    const { id, prevId } = JSON.parse(
      readFileSync(join(pasta, "meta", f), "utf8"),
    );
    snapshots[Number(m[1])] = { id, prevId };
  }
  return { journal, sqls, snapshots };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pasta = fileURLToPath(new URL("../../drizzle", import.meta.url));
  if (!existsSync(pasta)) {
    console.error("Pasta drizzle/ não encontrada.");
    process.exit(1);
  }
  const erros = verificarMigrations(carregar(pasta));
  if (erros.length > 0) {
    for (const e of erros) console.error(`::error::${e}`);
    console.error(
      "Migrations fora de sequência. Veja AGENTS.md, seção Migrations: uma em andamento por vez, depois de mesclar a main atualizada.",
    );
    process.exit(1);
  }
  console.log("Sequência de migrations consistente.");
}
