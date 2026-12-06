import { sql } from "drizzle-orm";
import { PgTransaction } from "drizzle-orm/pg-core";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL não definida (pooler do Supabase em modo transação).",
    );
  }
  // O pooler em modo transação não aceita prepared statements (ADR-003).
  // postgres 4 manda várias consultas seguidas na mesma conexão (pipeline), e o
  // Supavisor anterior à 2.10 (porta 6543, modo transação) as recebe e nunca
  // responde: a consulta fica presa e a página do título não carrega (#527).
  // `max_pipeline: 1` desliga isso. `query_timeout` é a rede de proteção: um
  // pooler que parar de responder rejeita a consulta em vez de pendurar a
  // página. Pool pequeno e `idle_timeout` evitam conexões ociosas na Vercel.
  const client = postgres(url, {
    prepare: false,
    max: 5,
    max_pipeline: 1,
    query_timeout: 10,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  return drizzle({ client, schema });
}

export type Db = ReturnType<typeof createDb>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

// Reaproveita o pool entre recargas do `next dev`.
const globalForDb = globalThis as unknown as { flomoDb?: Db };

// Cliente com o usuário do app (`flomo_app`, migration 0019): sozinho, lê e
// grava o catálogo e chama as funções de média, sob o RLS. Dados de usuário
// passam por `withUser` (ADR-003).
export function getDb(): Db {
  globalForDb.flomoDb ??= createDb();
  return globalForDb.flomoDb;
}

// Claims do JWT já validado pela borda (auth.getClaims()).
export type JwtClaims = { sub: string } & Record<string, unknown>;

const UUID_FORMAT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Executa `fn` numa transação com o papel `authenticated` e as claims do
// usuário, para o Postgres aplicar as policies. `set local` e
// `set_config(…, true)` valem só dentro da transação, o que é seguro no
// pooler em modo transação.
//
// Recebendo uma transação já aberta, `fn` roda num savepoint. Liberar o
// savepoint não desfaz o `set local`, então o papel e as claims são
// limpos ao final para o resto da transação externa voltar ao papel do
// servidor.
//
// Dentro de `fn`, uma consulta de cada vez (`await` em sequência), nunca
// `Promise.all` com o `tx`: numa transação o postgres.js manda as consultas
// simultâneas em fila na mesma conexão mesmo com `max_pipeline: 1`, e o
// Supavisor anterior à 2.10 não responde a elas (#527).
export async function withUser<T>(
  claims: JwtClaims,
  fn: (tx: Tx) => Promise<T>,
  db?: Db | Tx,
): Promise<T> {
  if (typeof claims.sub !== "string" || !UUID_FORMAT.test(claims.sub)) {
    throw new Error(
      "withUser exige as claims de um usuário autenticado (sub com o uuid do usuário).",
    );
  }
  // Só abre a conexão depois de validar as claims.
  const conn = db ?? getDb();
  const nested = conn instanceof PgTransaction;
  return conn.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('request.jwt.claims', ${JSON.stringify(claims)}, true)`,
    );
    await tx.execute(sql`set local role authenticated`);
    const result = await fn(tx);
    if (nested) {
      await tx.execute(sql`reset role`);
      await tx.execute(sql`select set_config('request.jwt.claims', '', true)`);
    }
    return result;
  });
}
