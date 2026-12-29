// Teste de atualização das migrations a partir da última versão lançada (#457).
// Monta um banco descartável com as migrations da última tag oficial, insere os
// dados sintéticos de atualizacao-semente.sql, aplica as migrations desta cópia
// e confere que todas entraram e que nenhuma tabela perdeu linhas.
//
// Uso: DATABASE_URL_UPGRADE=postgres://usuario:senha@localhost:5432/postgres \
//        node scripts/ci/atualizacao-migrations.mjs
// Só aceita Postgres local: o script apaga e recria o banco flomo_atualizacao.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const BANCO = "flomo_atualizacao";

// Tabelas em que uma migration apaga linhas de propósito. Chave "schema.tabela",
// valor com o motivo. Tirar a entrada depois que a migration sair numa versão.
export const PERDAS_ESPERADAS = {};

// Maior tag oficial X.Y.Z (com "v" nas antigas). Pré-lançamentos ficam de fora.
export function ultimaTagOficial(tags) {
  const oficiais = tags
    .map((tag) => ({ tag, m: /^v?(\d+)\.(\d+)\.(\d+)$/.exec(tag) }))
    .filter(({ m }) => m)
    .map(({ tag, m }) => ({ tag, n: [Number(m[1]), Number(m[2]), Number(m[3])] }));
  oficiais.sort((a, b) => a.n[0] - b.n[0] || a.n[1] - b.n[1] || a.n[2] - b.n[2]);
  return oficiais.at(-1)?.tag ?? null;
}

// antes e depois: { "schema.tabela": linhas }.
export function perdas(antes, depois, esperadas = PERDAS_ESPERADAS) {
  const erros = [];
  for (const [tabela, linhas] of Object.entries(antes)) {
    if (tabela in esperadas) continue;
    if (!(tabela in depois)) {
      if (linhas > 0) erros.push(`${tabela} sumiu e tinha ${linhas} linha(s)`);
    } else if (depois[tabela] < linhas) {
      erros.push(`${tabela} tinha ${linhas} linha(s) e ficou com ${depois[tabela]}`);
    }
  }
  return erros;
}

export function urlLocal(valor) {
  const url = new URL(valor);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.search) {
    throw new Error("DATABASE_URL_UPGRADE tem de apontar para um Postgres local, sem parâmetros.");
  }
  return url;
}

async function contar(sql) {
  const tabelas = await sql`
    select table_schema as schema, table_name as nome
    from information_schema.tables
    where table_type = 'BASE TABLE' and table_schema in ('public', 'auth')`;
  const contagens = {};
  for (const { schema, nome } of tabelas) {
    const [{ n }] = await sql`select count(*)::int as n from ${sql(schema)}.${sql(nome)}`;
    contagens[`${schema}.${nome}`] = n;
  }
  return contagens;
}

async function migrar(sql, pasta) {
  await migrate(drizzle(sql), { migrationsFolder: pasta });
  // O Drizzle pula sem erro a migration com data menor que a da última já
  // aplicada. Na produção ela nunca entraria.
  const journal = JSON.parse(readFileSync(join(pasta, "meta", "_journal.json"), "utf8"));
  const [{ n }] = await sql`select count(*)::int as n from drizzle.__drizzle_migrations`;
  if (n !== journal.entries.length) {
    throw new Error(
      `O journal tem ${journal.entries.length} migrations e o banco registrou ${n}. Confira a data ("when") das novas no _journal.json.`,
    );
  }
  return n;
}

async function executar() {
  const admin = urlLocal(process.env.DATABASE_URL_UPGRADE ?? "");
  const alvo = new URL(admin);
  alvo.pathname = `/${BANCO}`;

  const raiz = fileURLToPath(new URL("../..", import.meta.url));
  const git = (...args) => execFileSync("git", args, { cwd: raiz, maxBuffer: 64 * 1024 * 1024 });
  const psql = (url, ...args) =>
    execFileSync("psql", [url.href, "-v", "ON_ERROR_STOP=1", "-q", ...args], {
      cwd: raiz,
      stdio: ["ignore", "ignore", "inherit"],
    });

  const tag = ultimaTagOficial(git("tag", "--list").toString().split("\n"));
  if (!tag) throw new Error("Nenhuma tag de versão no clone. No CI, use fetch-depth: 0.");

  const pasta = mkdtempSync(join(tmpdir(), "flomo-atualizacao-"));
  let sql;
  try {
    execFileSync("tar", ["-x", "-C", pasta], { input: git("archive", `refs/tags/${tag}`, "drizzle") });

    psql(admin, "-c", `drop database if exists ${BANCO} with (force)`);
    psql(admin, "-c", `create database ${BANCO}`);
    psql(alvo, "-f", "scripts/ci/supabase-stub.sql");

    sql = postgres(alvo.href, { max: 1, onnotice: () => {} });
    const base = await migrar(sql, join(pasta, "drizzle"));
    console.log(`Banco no estado da ${tag}: ${base} migrations.`);

    psql(alvo, "-1", "-f", "scripts/ci/atualizacao-semente.sql");
    const antes = await contar(sql);

    const total = await migrar(sql, join(raiz, "drizzle"));
    console.log(`Atualizado: ${total - base} migration(s) nova(s).`);
    const depois = await contar(sql);

    const semDado = Object.keys(depois).filter((t) => !antes[t]);
    if (semDado.length > 0) {
      console.log(`Sem dado sintético antes da atualização: ${semDado.sort().join(", ")}`);
    }
    const erros = perdas(antes, depois);
    if (erros.length > 0) {
      throw new Error(`A atualização perdeu dados:\n${erros.join("\n")}`);
    }
    console.log("Atualização sem erro e sem perda de linhas.");
  } finally {
    await sql?.end();
    rmSync(pasta, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  executar().catch((erro) => {
    console.error(`::error::${erro.message}`);
    if (erro.cause) console.error(erro.cause);
    process.exit(1);
  });
}
