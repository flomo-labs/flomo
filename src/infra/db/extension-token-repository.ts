import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { ExtensionTokenRepository } from "@/domain/extension/ports";
import type { Db, Tx } from "./client";
import { extensionTokens } from "./schema";

// Roda dentro do `withUser` (RLS). O filtro por usuário vai também na query.
export function createExtensionTokenRepository(
  tx: Tx,
): ExtensionTokenRepository {
  return {
    async list(userId) {
      return tx
        .select({
          id: extensionTokens.id,
          name: extensionTokens.name,
          createdAt: extensionTokens.createdAt,
          lastUsedAt: extensionTokens.lastUsedAt,
          revokedAt: extensionTokens.revokedAt,
        })
        .from(extensionTokens)
        .where(eq(extensionTokens.userId, userId))
        .orderBy(desc(extensionTokens.createdAt));
    },
    async create(userId, name, tokenHash) {
      const [row] = await tx
        .insert(extensionTokens)
        .values({ userId, name, tokenHash })
        .returning({ id: extensionTokens.id });
      return row.id;
    },
    async revoke(userId, tokenId, now) {
      const rows = await tx
        .update(extensionTokens)
        .set({ revokedAt: now })
        .where(
          and(
            eq(extensionTokens.id, tokenId),
            eq(extensionTokens.userId, userId),
            isNull(extensionTokens.revokedAt),
          ),
        )
        .returning({ id: extensionTokens.id });
      return rows.length > 0;
    },
  };
}

// Sem sessão, com o usuário do servidor (`flomo_app`): devolve o dono do token
// e registra o uso, ou `null` se não existe ou foi revogado.
export async function resolveExtensionToken(
  db: Db | Tx,
  tokenHash: string,
): Promise<string | null> {
  const [row] = await db.execute<{ user_id: string | null }>(
    sql`select app.use_extension_token(${tokenHash}) as user_id`,
  );
  return row?.user_id ?? null;
}
