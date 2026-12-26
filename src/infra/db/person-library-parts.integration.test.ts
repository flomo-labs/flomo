import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { accountPrivacy, profiles, titles, userTitles } from "./schema";

// Exercita a migration 0100 (#1052): `app.library_of_overview` e
// `app.library_of_page`, pela pessoa logada que olha a biblioteca de outra.
afterAll(closeTestDb);

async function adult(tx: Tx) {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  await tx
    .update(profiles)
    .set({ handle: `t${id.replaceAll("-", "").slice(0, 12)}` })
    .where(eq(profiles.id, id));
  await tx
    .insert(accountPrivacy)
    .values({ userId: id, birthDate: "1990-01-01" });
  return id;
}

async function add(
  tx: Tx,
  userId: string,
  name: string,
  status: "watching" | "watchlist" = "watchlist",
  hidden = false,
) {
  const [row] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: name })
    .returning({ id: titles.id });
  await tx
    .insert(userTitles)
    .values({ userId, titleId: row!.id, status, hidden });
  return row!.id;
}

type Row = {
  title_id: string;
  title: string;
  total?: number;
  cursor_sort?: string;
  cursor_updated?: string;
};

const overview = (tx: Tx, viewer: string, owner: string, per = 12) =>
  asUser(tx, viewer, (u) =>
    u.execute<Row>(
      sql`select * from app.library_of_overview(${owner}::uuid, 'pt-BR', null, ${per}::integer)`,
    ),
  );

const page = (
  tx: Tx,
  viewer: string,
  owner: string,
  options: { query?: string; limit?: number; after?: Row } = {},
) =>
  asUser(tx, viewer, (u) =>
    u.execute<Row>(sql`select * from app.library_of_page(
      ${owner}::uuid, 'pt-BR', null, null,
      ${options.query ?? null}::text, ${options.limit ?? 60}::integer,
      ${options.after?.cursor_sort ?? null}::timestamptz,
      ${options.after?.cursor_updated ?? null}::timestamptz,
      ${options.after?.title_id ?? null}::uuid)`),
  );

describe("biblioteca de outra pessoa em partes", () => {
  it("a visão geral corta por situação, dá o total e não traz ocultos", () =>
    inRollback(async (tx) => {
      const [viewer, owner] = [await adult(tx), await adult(tx)];
      for (let i = 0; i < 3; i++) await add(tx, owner, `Filme ${i}`);
      await add(tx, owner, "Vendo", "watching");
      await add(tx, owner, "Escondido", "watching", true);
      const rows = [...(await overview(tx, viewer, owner, 2))];
      expect(rows).toHaveLength(3);
      expect(rows.map((r) => r.total).sort()).toEqual([1, 3, 3]);
      expect(rows.map((r) => r.title)).not.toContain("Escondido");
    }));

  it("os lotes entregam cada título uma vez", () =>
    inRollback(async (tx) => {
      const [viewer, owner] = [await adult(tx), await adult(tx)];
      const ids: string[] = [];
      for (let i = 0; i < 5; i++) ids.push(await add(tx, owner, `Filme ${i}`));
      const seen: string[] = [];
      let after: Row | undefined;
      for (;;) {
        const rows = [
          ...(await page(tx, viewer, owner, { limit: 2, after })),
        ];
        if (rows.length === 0) break;
        seen.push(...rows.map((r) => r.title_id));
        after = rows.at(-1);
      }
      expect(seen.sort()).toEqual(ids.sort());
    }));

  it("a busca ignora acento e maiúscula", () =>
    inRollback(async (tx) => {
      const [viewer, owner] = [await adult(tx), await adult(tx)];
      await add(tx, owner, "Ação Imediata");
      await add(tx, owner, "Outro");
      const rows = [...(await page(tx, viewer, owner, { query: " acao " }))];
      expect(rows.map((r) => r.title)).toEqual(["Ação Imediata"]);
    }));

  it("sem permissão não sai título nem total", () =>
    inRollback(async (tx) => {
      const [viewer, owner] = [await adult(tx), await adult(tx)];
      await add(tx, owner, "Filme");
      await tx
        .update(accountPrivacy)
        .set({ libraryOpen: false })
        .where(eq(accountPrivacy.userId, owner));
      expect([...(await overview(tx, viewer, owner))]).toEqual([]);
      expect([...(await page(tx, viewer, owner))]).toEqual([]);
    }));

  it("as funções de uso interno não podem ser chamadas pelo app", () =>
    inRollback(async (tx) => {
      const [viewer, owner] = [await adult(tx), await adult(tx)];
      await expect(
        asUser(tx, viewer, (u) =>
          u.execute(
            sql`select * from app.library_of_keys(${owner}::uuid, 'pt-BR', null)`,
          ),
        ),
      ).rejects.toThrow();
    }));
});
