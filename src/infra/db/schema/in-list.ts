import { sql } from "drizzle-orm";

// `coluna in ('a', 'b')` para CHECKs de listas fechadas do domínio. Só valores
// do código (constantes), nunca entrada de usuário.
export function inList(column: unknown, values: readonly string[]) {
  return sql`${column} in (${sql.raw(values.map((v) => `'${v}'`).join(", "))})`;
}
