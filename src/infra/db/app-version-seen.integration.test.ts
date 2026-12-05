import { readFileSync } from "node:fs";
import { join } from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import type { AppVersionSeenRepository } from "@/domain/app-version/ports";
import { createAppVersionSeenRepository } from "./app-version-seen-repository";
import { appVersionSeen, profiles } from "./schema";

// Exercita as migrations 0039 e 0040 e o repositório: tabela `app_version_seen` (RLS só do dono,
// cascata a partir do perfil, formato da versão, updated_at e o gatilho que
// impede o registro de voltar para uma versão menor).
afterAll(closeTestDb);

const INSUFFICIENT_PRIVILEGE = "42501";
const CHECK_VIOLATION = "23514";
const UNIQUE_VIOLATION = "23505";

function pgError(code: string) {
  return expect.objectContaining({
    cause: expect.objectContaining({ code }),
  });
}

describe("app_version_seen", () => {
  it("anônimo não toca na tabela", () =>
    inRollback(async (tx) => {
      await expect(
        tx.transaction(async (sp) => {
          await sp.execute(sql`set local role anon`);
          await sp.select().from(appVersionSeen);
        }),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
    }));

  it("o dono cria, lê, altera e apaga a própria linha", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      await asUser(tx, me, (utx) =>
        utx.insert(appVersionSeen).values({ userId: me, version: "0.12.4" }),
      );
      const [row] = await asUser(tx, me, (utx) =>
        utx.select().from(appVersionSeen),
      );
      expect(row?.version).toBe("0.12.4");

      await asUser(tx, me, (utx) =>
        utx
          .update(appVersionSeen)
          .set({ version: "0.13.0" })
          .where(eq(appVersionSeen.userId, me)),
      );
      const [changed] = await asUser(tx, me, (utx) =>
        utx.select().from(appVersionSeen),
      );
      expect(changed?.version).toBe("0.13.0");

      await asUser(tx, me, (utx) =>
        utx.delete(appVersionSeen).where(eq(appVersionSeen.userId, me)),
      );
      expect(
        await asUser(tx, me, (utx) => utx.select().from(appVersionSeen)),
      ).toHaveLength(0);
    }));

  it("ninguém grava nem lê a linha de outro usuário", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const other = await createUser(tx);
      await expect(
        asUser(tx, me, (utx) =>
          utx
            .insert(appVersionSeen)
            .values({ userId: other, version: "0.12.4" }),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));

      await asUser(tx, other, (utx) =>
        utx.insert(appVersionSeen).values({ userId: other, version: "0.12.4" }),
      );
      expect(
        await asUser(tx, me, (utx) => utx.select().from(appVersionSeen)),
      ).toHaveLength(0);
      const updated = await asUser(tx, me, (utx) =>
        utx
          .update(appVersionSeen)
          .set({ version: "9.9.9" })
          .where(eq(appVersionSeen.userId, other))
          .returning(),
      );
      expect(updated).toHaveLength(0);
      const deleted = await asUser(tx, me, (utx) =>
        utx
          .delete(appVersionSeen)
          .where(eq(appVersionSeen.userId, other))
          .returning(),
      );
      expect(deleted).toHaveLength(0);
    }));

  it("uma linha por usuário", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      await asUser(tx, me, (utx) =>
        utx.insert(appVersionSeen).values({ userId: me, version: "0.12.4" }),
      );
      await expect(
        asUser(tx, me, (utx) =>
          utx.insert(appVersionSeen).values({ userId: me, version: "0.12.4" }),
        ),
      ).rejects.toEqual(pgError(UNIQUE_VIOLATION));
    }));

  it("só aceita versão no formato X.Y.Z (sufixo opcional)", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      for (const bad of ["", "1.2", "v1.2.3", "1.2.3.4", "a.b.c", "1.2.3-"]) {
        await expect(
          tx.transaction((sp) =>
            asUser(sp, me, (utx) =>
              utx.insert(appVersionSeen).values({ userId: me, version: bad }),
            ),
          ),
          `versão "${bad}"`,
        ).rejects.toEqual(pgError(CHECK_VIOLATION));
      }
      await asUser(tx, me, (utx) =>
        utx
          .insert(appVersionSeen)
          .values({ userId: me, version: "1.0.0-beta.3" }),
      );
    }));

  it("o registro não volta para uma versão menor; repetir a mesma não dá erro", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      await asUser(tx, me, (utx) =>
        utx.insert(appVersionSeen).values({ userId: me, version: "0.12.4" }),
      );
      const gravar = (version: string) =>
        asUser(tx, me, async (utx) => {
          await utx
            .update(appVersionSeen)
            .set({ version })
            .where(eq(appVersionSeen.userId, me));
          const [row] = await utx.select().from(appVersionSeen);
          return row?.version;
        });

      expect(await gravar("0.12.4")).toBe("0.12.4");
      expect(await gravar("0.12.3")).toBe("0.12.4");
      expect(await gravar("0.2.9")).toBe("0.12.4");
      expect(await gravar("0.12.10")).toBe("0.12.10");
      expect(await gravar("0.12.9")).toBe("0.12.10");
      expect(await gravar("1.0.0")).toBe("1.0.0");
      // Migration 0040: com os mesmos números, a final não volta para a de
      // pré-lançamento.
      expect(await gravar("1.0.0-rc.1")).toBe("1.0.0");
      expect(await gravar("1.0.1-rc.1")).toBe("1.0.1-rc.1");
      expect(await gravar("1.0.1")).toBe("1.0.1");
    }));

  it("o repositório lê, grava, inicializa e não retrocede", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const run = <T>(fn: (repo: AppVersionSeenRepository) => Promise<T>) =>
        asUser(tx, me, (utx) => fn(createAppVersionSeenRepository(utx)));

      expect(await run((r) => r.get(me))).toBeNull();
      await run((r) => r.initialize(me, "0.12.4"));
      expect(await run((r) => r.get(me))).toBe("0.12.4");
      // Inicializar de novo não altera o existente.
      await run((r) => r.initialize(me, "0.13.0"));
      expect(await run((r) => r.get(me))).toBe("0.12.4");
      await run((r) => r.markSeen(me, "0.13.0"));
      expect(await run((r) => r.get(me))).toBe("0.13.0");
      await run((r) => r.markSeen(me, "0.12.0"));
      expect(await run((r) => r.get(me))).toBe("0.13.0");
      await run((r) => r.markSeen(me, "0.13.0"));
      expect(await run((r) => r.get(me))).toBe("0.13.0");
    }));

  it("o repositório de uma conta não enxerga a versão de outra", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const other = await createUser(tx);
      await asUser(tx, other, (utx) =>
        createAppVersionSeenRepository(utx).markSeen(other, "0.13.0"),
      );
      expect(
        await asUser(tx, me, (utx) =>
          createAppVersionSeenRepository(utx).get(other),
        ),
      ).toBeNull();
      await expect(
        asUser(tx, me, (utx) =>
          createAppVersionSeenRepository(utx).markSeen(other, "9.9.9"),
        ),
      ).rejects.toEqual(pgError(INSUFFICIENT_PRIVILEGE));
    }));

  it("o trigger atualiza updated_at ao alterar", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      const old = new Date("2020-01-01T00:00:00Z");
      await asUser(tx, me, (utx) =>
        utx
          .insert(appVersionSeen)
          .values({ userId: me, version: "0.12.4", updatedAt: old }),
      );
      await asUser(tx, me, (utx) =>
        utx
          .update(appVersionSeen)
          .set({ version: "0.13.0" })
          .where(eq(appVersionSeen.userId, me)),
      );
      const [row] = await asUser(tx, me, (utx) =>
        utx.select().from(appVersionSeen),
      );
      expect(row?.updatedAt.getTime()).toBeGreaterThan(old.getTime());
    }));

  it("apagar o perfil apaga o registro (cascata)", () =>
    inRollback(async (tx) => {
      const me = await createUser(tx);
      await asUser(tx, me, (utx) =>
        utx.insert(appVersionSeen).values({ userId: me, version: "0.12.4" }),
      );
      await tx.delete(profiles).where(eq(profiles.id, me));
      expect(
        await tx
          .select()
          .from(appVersionSeen)
          .where(eq(appVersionSeen.userId, me)),
      ).toHaveLength(0);
    }));

  // Migration 0041 (#491): contas que já concluíram a configuração ganham a
  // 0.12.4 como vista; as que ainda têm o handle provisório ficam de fora.
  it("o backfill da 0041 cobre só contas com handle definitivo e não altera linhas existentes", () =>
    inRollback(async (tx) => {
      const antiga = await createUser(tx);
      const comLinha = await createUser(tx);
      const semConfiguracao = await createUser(tx);
      await tx
        .update(profiles)
        .set({ handle: `antiga${antiga.slice(0, 8)}` })
        .where(eq(profiles.id, antiga));
      await tx
        .update(profiles)
        .set({ handle: `comlinha${comLinha.slice(0, 8)}` })
        .where(eq(profiles.id, comLinha));
      await tx
        .insert(appVersionSeen)
        .values({ userId: comLinha, version: "0.13.0" });

      const migration = readFileSync(
        join(
          process.cwd(),
          "drizzle",
          "0041_backfill_versao_vista_contas_antigas.sql",
        ),
        "utf8",
      );
      await tx.execute(sql.raw(migration));
      await tx.execute(sql.raw(migration)); // idempotente

      const versions = Object.fromEntries(
        (await tx.select().from(appVersionSeen)).map((r) => [
          r.userId,
          r.version,
        ]),
      );
      expect(versions[antiga]).toBe("0.12.4");
      expect(versions[comLinha]).toBe("0.13.0");
      expect(versions[semConfiguracao]).toBeUndefined();
    }));
});
