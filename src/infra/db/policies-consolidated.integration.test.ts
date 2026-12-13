import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  expectNoAccess,
  inRollback,
} from "./integration-test-utils";
import { blocks, comments, profiles, titles, userRoles } from "./schema";

// Migration 0077: junta as policies permissivas de leitura de `comments` e
// `user_roles` (aviso multiple_permissive_policies do verificador do Supabase)
// sem mudar quem lê o quê. A leitura de comentários de outras pessoas segue
// coberta em comments-read.integration.test.ts e a de papéis em
// early-access.integration.test.ts; aqui ficam a forma das policies e a
// equivalência dos dois cenários que a junção poderia quebrar.
afterAll(closeTestDb);

async function person(tx: Tx) {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  await tx
    .update(profiles)
    .set({ handle: `t${id.replaceAll("-", "").slice(0, 12)}` })
    .where(eq(profiles.id, id));
  return id;
}

async function title(tx: Tx) {
  const [row] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Filme" })
    .returning({ id: titles.id });
  return row.id;
}

describe("policies consolidadas (migration 0077)", () => {
  it("há uma única policy permissiva de leitura para authenticated em comments e user_roles", () =>
    inRollback(async (tx) => {
      const rows = (await tx.execute(sql`
        select tablename, cmd, count(*)::int as n
        from pg_policies
        where schemaname = 'public'
          and tablename in ('comments', 'user_roles')
          and permissive = 'PERMISSIVE'
          and 'authenticated' = any(roles)
          and cmd in ('SELECT', 'ALL')
        group by tablename, cmd
      `)) as unknown as { tablename: string; cmd: string; n: number }[];
      // Nenhuma policy ALL (ela também vale para SELECT) e uma SELECT por tabela.
      expect(rows.filter((r) => r.cmd === "ALL")).toEqual([]);
      expect(
        rows
          .filter((r) => r.cmd === "SELECT")
          .map((r) => [r.tablename, r.n])
          .sort(),
      ).toEqual([
        ["comments", 1],
        ["user_roles", 1],
      ]);
    }));

  it("comentários: o autor segue escrevendo só os próprios e lendo todos os seus, qualquer que seja o estado", () =>
    inRollback(async (tx) => {
      const author = await person(tx);
      const other = await person(tx);
      const titleId = await title(tx);
      const mine = await asUser(tx, author, async (t) => {
        const [row] = await t
          .insert(comments)
          .values({ userId: author, titleId, body: "meu" })
          .returning({ id: comments.id });
        return row.id;
      });
      // Gravar como outra pessoa continua recusado.
      await expect(
        asUser(tx, other, (t) =>
          t.transaction((sp) =>
            sp.insert(comments).values({ userId: author, titleId, body: "x" }),
          ),
        ),
      ).rejects.toBeDefined();
      // Moderação oculta: o autor ainda lê, outra pessoa não.
      await tx
        .update(comments)
        .set({ moderationStatus: "hidden" })
        .where(eq(comments.id, mine));
      const read = (viewer: string) =>
        asUser(tx, viewer, async (t) =>
          (
            await t
              .select({ id: comments.id })
              .from(comments)
              .where(eq(comments.titleId, titleId))
          ).map((r) => r.id),
        );
      expect(await read(author)).toEqual([mine]);
      expect(await read(other)).toEqual([]);
      // Editar e apagar os próprios; os alheios não.
      await asUser(tx, author, (t) =>
        t
          .update(comments)
          .set({ body: "editado" })
          .where(eq(comments.id, mine)),
      );
      await expectNoAccess(() =>
        asUser(tx, other, (t) =>
          t
            .update(comments)
            .set({ body: "invadido" })
            .where(eq(comments.id, mine))
            .returning({ id: comments.id }),
        ),
      );
      await expectNoAccess(() =>
        asUser(tx, other, (t) =>
          t
            .delete(comments)
            .where(eq(comments.id, mine))
            .returning({ id: comments.id }),
        ),
      );
      const removed = await asUser(tx, author, (t) =>
        t
          .delete(comments)
          .where(eq(comments.id, mine))
          .returning({ id: comments.id }),
      );
      expect(removed).toHaveLength(1);
    }));

  it("comentários: quem foi bloqueado pelo autor continua sem ler, e o autor lê os próprios mesmo assim", () =>
    inRollback(async (tx) => {
      const author = await person(tx);
      const blocked = await person(tx);
      const titleId = await title(tx);
      const [row] = await tx
        .insert(comments)
        .values({ userId: author, titleId, body: "oi" })
        .returning({ id: comments.id });
      await tx.insert(blocks).values({ blockerId: author, blockedId: blocked });
      const read = (viewer: string) =>
        asUser(tx, viewer, async (t) =>
          (
            await t
              .select({ id: comments.id })
              .from(comments)
              .where(eq(comments.titleId, titleId))
          ).map((r) => r.id),
        );
      expect(await read(blocked)).toEqual([]);
      expect(await read(author)).toEqual([row.id]);
    }));

  it("papéis: a pessoa comum lê só a própria linha e quem é admin lê todas", () =>
    inRollback(async (tx) => {
      const adm = await person(tx);
      const mod = await person(tx);
      const comum = await person(tx);
      await tx.insert(userRoles).values([
        { userId: adm, role: "admin" },
        { userId: mod, role: "moderator" },
      ]);
      const ids = (viewer: string) =>
        asUser(tx, viewer, async (t) =>
          (await t.select({ id: userRoles.userId }).from(userRoles)).map(
            (r) => r.id,
          ),
        );
      expect(await ids(comum)).toEqual([]);
      expect(await ids(mod)).toEqual([mod]);
      const lidoAdm = await ids(adm);
      expect(lidoAdm).toEqual(expect.arrayContaining([adm, mod]));
    }));
});
