import { sql } from "drizzle-orm";
import { withUser, type Db, type JwtClaims, type Tx } from "./client";

// A migration 0115 e o código sobem juntos: por alguns minutos o código pode
// rodar sem a função.
function isFunctionMissing(error: unknown): boolean {
  const cause = (error as { cause?: { code?: unknown } }).cause;
  return cause?.code === "42883";
}

// Gasta um uso da ação no limite do banco, que vale entre todas as instâncias
// (migration 0115, #751). Falso = passou do limite. Roda em transação própria,
// para o uso contar mesmo que a ação falhe depois.
export async function consumeActionLimit(
  claims: JwtClaims,
  action: "avatar",
  db?: Db | Tx,
): Promise<boolean> {
  try {
    return await withUser(
      claims,
      async (tx) => {
        const [row] = await tx.execute<{ allowed: boolean }>(
          sql`select app.consume_action_limit(${action}) as allowed`,
        );
        return row.allowed;
      },
      db,
    );
  } catch (error) {
    if (isFunctionMissing(error)) return true;
    throw error;
  }
}
