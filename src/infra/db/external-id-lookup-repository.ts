import { and, eq, sql } from "drizzle-orm";
import type { ExternalIdMatch, ExternalIdSource } from "@/domain/catalog/ports";
import type { Db, Tx } from "./client";
import { externalIdLookups } from "./schema";

// Resposta guardada mais velha que isto é pedida de novo ao provedor (o TMDB
// permite guardar dados por até 6 meses).
const MAX_AGE = sql`interval '180 days'`;

// Respostas do provedor para ids do TheTVDB e do IMDb (#526). Usa o cliente do
// servidor (`flomo_app`), o único com acesso à tabela.
export function createExternalIdLookupStore(db: Db | Tx) {
  return {
    async get(
      source: ExternalIdSource,
      externalId: string,
    ): Promise<ExternalIdMatch | null> {
      const [row] = await db
        .select({ match: externalIdLookups.match })
        .from(externalIdLookups)
        .where(
          and(
            eq(externalIdLookups.source, source),
            eq(externalIdLookups.externalId, externalId),
            sql`${externalIdLookups.fetchedAt} > now() - ${MAX_AGE}`,
          ),
        );
      return row ? (row.match as ExternalIdMatch) : null;
    },

    async put(
      source: ExternalIdSource,
      externalId: string,
      match: ExternalIdMatch,
    ): Promise<void> {
      await db
        .insert(externalIdLookups)
        .values({ source, externalId, match })
        .onConflictDoUpdate({
          target: [externalIdLookups.source, externalIdLookups.externalId],
          set: { match: sql`excluded.match`, fetchedAt: sql`now()` },
        });
    },
  };
}

export type ExternalIdLookupStore = ReturnType<
  typeof createExternalIdLookupStore
>;
