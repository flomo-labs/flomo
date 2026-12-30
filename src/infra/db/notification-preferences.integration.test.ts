import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  expectNoAccess,
  inRollback,
} from "./integration-test-utils";
import { createNotificationRepository } from "./notification-repository";
import { follows, notificationPreferences } from "./schema";

// Preferências de notificação (migration 0076, #825): padrão ligado, um
// interruptor por tipo, tipos fixos recusados, notificação desligada não é
// criada (nem pelos eventos) e a escrita só passa pela função.
afterAll(closeTestDb);

async function create(tx: Tx, user: string, type: string, actor?: string) {
  const [r] = await tx.execute<{ id: string | null }>(
    sql`select app.notification_create(${user}::uuid, ${type}, ${actor ?? null}::uuid) as id`,
  );
  return r.id;
}

describe("preferências de notificação", () => {
  it("tudo ligado por padrão; liga e desliga um tipo sem mexer nos outros", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      await asUser(tx, a, async (utx) => {
        const r = createNotificationRepository(utx);
        expect(await r.getPreferences()).toEqual({
          follow_request: true,
          new_follower: true,
          follow_accepted: true,
          idea_status: true,
    import_done: true,
          comment_like: true,
        });
        await r.setPreference("comment_like", false);
        await r.setPreference("comment_like", false);
        expect((await r.getPreferences()).comment_like).toBe(false);
        expect((await r.getPreferences()).new_follower).toBe(true);
        await r.setPreference("comment_like", true);
        expect((await r.getPreferences()).comment_like).toBe(true);
      });
    });
  });

  it("não cria a notificação do tipo desligado; os outros e os fixos seguem", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      const b = await createUser(tx);
      await asUser(tx, a, (utx) =>
        createNotificationRepository(utx).setPreference("new_follower", false),
      );
      expect(await create(tx, a, "new_follower", b)).toBeNull();
      expect(await create(tx, a, "follow_request", b)).not.toBeNull();
      expect(await create(tx, a, "moderation_notice")).not.toBeNull();
      // A preferência é de quem recebe: o outro lado continua recebendo.
      expect(await create(tx, b, "new_follower", a)).not.toBeNull();
      // Religar volta a criar.
      await asUser(tx, a, (utx) =>
        createNotificationRepository(utx).setPreference("new_follower", true),
      );
      expect(await create(tx, a, "new_follower", b)).not.toBeNull();
    });
  });

  it("o evento real (seguir) respeita a preferência", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      const b = await createUser(tx);
      await asUser(tx, a, (utx) =>
        createNotificationRepository(utx).setPreference("new_follower", false),
      );
      await tx.insert(follows).values({ followerId: b, followeeId: a });
      const items = await asUser(tx, a, (utx) =>
        createNotificationRepository(utx).list(),
      );
      expect(items.items).toHaveLength(0);
    });
  });

  it("recusa os tipos fixos e valores inválidos, mesmo chamando direto", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      for (const type of [
        "moderation_notice",
        "moderation_sanction",
        "report_outcome",
        "contest_outcome",
        "Tipo Inválido",
      ]) {
        await tx.execute(sql`savepoint s`);
        await expect(
          asUser(tx, a, (utx) =>
            utx.execute(
              sql`select app.notification_preference_set(${type}, false)`,
            ),
          ),
        ).rejects.toThrow();
        await tx.execute(sql`rollback to savepoint s`);
      }
    });
  });

  it("limita as escolhas por pessoa", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      await asUser(tx, a, async (utx) => {
        for (let i = 0; i < 50; i++) {
          const t = `tipo_${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`;
          await utx.execute(
            sql`select app.notification_preference_set(${t}, false)`,
          );
        }
      });
      await tx.execute(sql`savepoint s`);
      await expect(
        asUser(tx, a, (utx) =>
          utx.execute(
            sql`select app.notification_preference_set('mais', false)`,
          ),
        ),
      ).rejects.toThrow();
      await tx.execute(sql`rollback to savepoint s`);
    });
  });

  it("cada pessoa lê só as próprias; o cliente não escreve direto", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      const b = await createUser(tx);
      await asUser(tx, a, (utx) =>
        createNotificationRepository(utx).setPreference("comment_like", false),
      );
      expect(
        (
          await asUser(tx, b, (utx) =>
            createNotificationRepository(utx).getPreferences(),
          )
        ).comment_like,
      ).toBe(true);
      const rows = await asUser(tx, b, (utx) =>
        utx.select().from(notificationPreferences),
      );
      expect(rows.filter((r) => r.userId === a)).toHaveLength(0);
      await expectNoAccess(() =>
        asUser(tx, b, (utx) =>
          utx.insert(notificationPreferences).values({
            userId: b,
            type: "moderation_notice",
            enabled: false,
          }),
        ).then((r) => [r]),
      );
      await expectNoAccess(() =>
        asUser(tx, b, (utx) =>
          utx
            .update(notificationPreferences)
            .set({ enabled: true })
            .returning(),
        ),
      );
    });
  });
});
