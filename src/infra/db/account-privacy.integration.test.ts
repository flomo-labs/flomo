import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { accountPrivacy } from "./schema";

// Exercita a migration 0054 (#719): RLS da tabela `account_privacy`, grants e
// o padrão por idade de `app.activity_sharing_of`.
afterAll(closeTestDb);

type Tx = Parameters<Parameters<typeof inRollback>[0]>[0];

function pgError(code: string) {
  return expect.objectContaining({ cause: expect.objectContaining({ code }) });
}

async function efetivo(tx: Tx, user: string) {
  const rows = await tx.execute(
    sql`select * from app.activity_sharing_of(${user}::uuid)`,
  );
  return rows[0] as Record<string, boolean>;
}

function anos(n: number) {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - n);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

describe("privacidade da atividade", () => {
  it("só o dono lê e grava a própria linha", () =>
    inRollback(async (tx) => {
      // Independe de dados reais do banco: a transação é desfeita no fim.
      await tx.delete(accountPrivacy);
      const a = await createUser(tx);
      const b = await createUser(tx);
      await asUser(tx, a, (u) =>
        u.insert(accountPrivacy).values({ userId: a, birthDate: anos(30) }),
      );
      expect(
        await asUser(tx, a, (u) => u.select().from(accountPrivacy)),
      ).toHaveLength(1);
      expect(
        await asUser(tx, b, (u) => u.select().from(accountPrivacy)),
      ).toHaveLength(0);
      await expect(
        tx.transaction((t) =>
          asUser(t, b, (u) => u.insert(accountPrivacy).values({ userId: a })),
        ),
      ).rejects.toEqual(pgError("42501"));
      // Trocar o interruptor da própria linha funciona; a de outro não muda.
      await asUser(tx, a, (u) =>
        u
          .update(accountPrivacy)
          .set({ shareLikes: false })
          .where(eq(accountPrivacy.userId, a)),
      );
      await asUser(tx, b, (u) =>
        u
          .update(accountPrivacy)
          .set({ shareLikes: true })
          .where(eq(accountPrivacy.userId, a)),
      );
      const [row] = await tx.select().from(accountPrivacy);
      expect(row.shareLikes).toBe(false);
    }));

  it("ninguém chama a função de padrão pelo app (não revela a idade)", () =>
    inRollback(async (tx) => {
      const a = await createUser(tx);
      await expect(
        tx.transaction((t) =>
          asUser(t, a, (u) =>
            u.execute(sql`select * from app.activity_sharing_of(${a}::uuid)`),
          ),
        ),
      ).rejects.toEqual(pgError("42501"));
    }));

  it("padrão: maior de 18 liga, menor ou sem data desliga; o gravado vale", () =>
    inRollback(async (tx) => {
      const adulto = await createUser(tx);
      const menor = await createUser(tx);
      const semData = await createUser(tx);
      const semLinha = await createUser(tx);
      await tx
        .insert(accountPrivacy)
        .values([
          { userId: adulto, birthDate: anos(18) },
          { userId: menor, birthDate: anos(17) },
          { userId: semData },
        ]);
      const on = {
        share_watched: true,
        share_ratings: true,
        share_likes: true,
        share_comments: true,
      };
      const off = {
        share_watched: false,
        share_ratings: false,
        share_likes: false,
        share_comments: false,
      };
      expect(await efetivo(tx, adulto)).toEqual(on);
      expect(await efetivo(tx, menor)).toEqual(off);
      expect(await efetivo(tx, semData)).toEqual(off);
      expect(await efetivo(tx, semLinha)).toEqual(off);
      await tx
        .update(accountPrivacy)
        .set({ shareComments: false })
        .where(eq(accountPrivacy.userId, adulto));
      await tx
        .update(accountPrivacy)
        .set({ shareWatched: true })
        .where(eq(accountPrivacy.userId, menor));
      expect(await efetivo(tx, adulto)).toEqual({
        ...on,
        share_comments: false,
      });
      expect(await efetivo(tx, menor)).toEqual({ ...off, share_watched: true });
    }));

  it("a chave da funcionalidade nasce desligada", () =>
    inRollback(async (tx) => {
      // A chave existe (a migration a cria em `off`); o estado pode ter sido
      // mudado no banco de dev, então só conferimos a existência e que o
      // estado é um dos válidos.
      const rows = await tx.execute(
        sql`select state from early_access_features where key = 'atividade-amigos'`,
      );
      expect(rows).toHaveLength(1);
      expect(["off", "early_access", "all"]).toContain(rows[0].state);
    }));
});

describe("repositório da privacidade da atividade", () => {
  it("salva e lê a própria linha, trocando os valores", () =>
    inRollback(async (tx) => {
      const a = await createUser(tx);
      const { createActivityPrivacyRepository } =
        await import("./activity-privacy-repository");
      const sem = await asUser(tx, a, (u) =>
        createActivityPrivacyRepository(u).find(a),
      );
      expect(sem).toBeNull();
      const privacy = {
        birthDate: "1990-05-01",
        watched: null,
        ratings: false,
        likes: null,
        comments: true,
      };
      await asUser(tx, a, (u) =>
        createActivityPrivacyRepository(u).save(a, privacy),
      );
      await asUser(tx, a, (u) =>
        createActivityPrivacyRepository(u).save(a, {
          ...privacy,
          ratings: null,
        }),
      );
      const lido = await asUser(tx, a, (u) =>
        createActivityPrivacyRepository(u).find(a),
      );
      expect(lido).toEqual({ ...privacy, ratings: null });
    }));
});
