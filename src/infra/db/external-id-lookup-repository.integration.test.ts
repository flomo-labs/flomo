import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { ExternalIdMatch } from "@/domain/catalog/ports";
import { createExternalIdLookupStore } from "./external-id-lookup-repository";
import { closeTestDb, inRollback } from "./integration-test-utils";

afterAll(closeTestDb);

const match: ExternalIdMatch = {
  movies: [],
  series: [],
  episodes: [
    { show: { mediaType: "tv", externalId: "1" }, season: 1, number: 2 },
  ],
};

describe("consultas por id externo", () => {
  it("o usuário do app grava, lê, atualiza e ignora resposta vencida", () =>
    inRollback(async (tx) => {
      await tx.execute(
        sql`grant flomo_app to current_user with inherit false, set true`,
      );
      await tx.execute(sql`set local role flomo_app`);
      const store = createExternalIdLookupStore(tx);
      const id = "999999999999";

      expect(await store.get("tvdb_id", id)).toBeNull();
      await store.put("tvdb_id", id, match);
      expect(await store.get("tvdb_id", id)).toEqual(match);
      expect(await store.get("imdb_id", id)).toBeNull();

      await tx.execute(sql`
        update public.external_id_lookups
        set fetched_at = now() - interval '181 days'
        where source = 'tvdb_id' and external_id = ${id}
      `);
      expect(await store.get("tvdb_id", id)).toBeNull();
      await store.put("tvdb_id", id, match);
      expect(await store.get("tvdb_id", id)).toEqual(match);
    }));
});
