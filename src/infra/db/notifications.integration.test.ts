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
import { blocks, notifications } from "./schema";

// Notificações (migration 0074, #823): criação só pela função, leitura só da
// dona, bloqueio, grupos, contagem com teto e retenção. Filtra pelos ids
// criados: o flomo-dev tem dados reais.
afterAll(closeTestDb);

async function create(
  tx: Tx,
  user: string,
  type: string,
  opts: { actor?: string | null; group?: string | null } = {},
) {
  const [r] = await tx.execute<{ id: string | null }>(
    sql`select app.notification_create(${user}::uuid, ${type}, ${opts.actor ?? null}::uuid, 'profile', ${opts.actor ?? null}::uuid, ${opts.group ?? null}) as id`,
  );
  return r.id;
}

const repo = (tx: Tx, user: string) =>
  asUser(tx, user, async (utx) => {
    const r = createNotificationRepository(utx);
    return { list: await r.list(), count: await r.unreadCount() };
  });

describe("notificações", () => {
  it("cria, lista com o ator e conta; marca uma e todas como lidas", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      const b = await createUser(tx);
      await create(tx, a, "new_follower", { actor: b });
      await create(tx, a, "moderation_notice");
      const { list, count } = await repo(tx, a);
      expect(count).toBe(2);
      expect(list.items.map((i) => i.type).sort()).toEqual([
        "moderation_notice",
        "new_follower",
      ]);
      const follower = list.items.find((i) => i.type === "new_follower");
      expect(follower?.actor?.id).toBe(b);
      expect(
        list.items.find((i) => i.type === "moderation_notice")?.actor,
      ).toBe(null);
      await asUser(tx, a, async (utx) => {
        const r = createNotificationRepository(utx);
        expect(await r.markRead(follower!.id)).toBe(true);
        expect(await r.markRead(follower!.id)).toBe(false);
        expect(await r.unreadCount()).toBe(1);
        expect(await r.markAllRead()).toBe(1);
        expect(await r.unreadCount()).toBe(0);
      });
    });
  });

  it("só a dona vê e marca; o cliente não escreve nem chama a criação", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      const b = await createUser(tx);
      const id = await create(tx, a, "new_follower", { actor: b });
      expect((await repo(tx, b)).list.items).toHaveLength(0);
      await asUser(tx, b, async (utx) => {
        expect(await createNotificationRepository(utx).markRead(id!)).toBe(
          false,
        );
      });
      const rows = await asUser(tx, b, (utx) =>
        utx.select({ id: notifications.id }).from(notifications),
      );
      expect(rows.filter((r) => r.id === id)).toHaveLength(0);
      await expectNoAccess(() =>
        asUser(tx, b, (utx) =>
          utx.insert(notifications).values({ userId: b, type: "new_follower" }),
        ).then((r) => [r]),
      );
      await expectNoAccess(() =>
        asUser(tx, b, (utx) =>
          utx.execute(
            sql`select app.notification_create(${b}::uuid, 'new_follower')`,
          ),
        ),
      );
    });
  });

  it("não cria para si mesmo nem entre quem bloqueou e quem foi bloqueado", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      const b = await createUser(tx);
      expect(await create(tx, a, "new_follower", { actor: a })).toBeNull();
      await tx.insert(blocks).values({ blockerId: a, blockedId: b });
      expect(await create(tx, a, "new_follower", { actor: b })).toBeNull();
      expect(await create(tx, b, "new_follower", { actor: a })).toBeNull();
    });
  });

  it("esconde a notificação de quem foi bloqueado depois", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      const b = await createUser(tx);
      await create(tx, a, "new_follower", { actor: b });
      expect((await repo(tx, a)).count).toBe(1);
      await tx.insert(blocks).values({ blockerId: a, blockedId: b });
      const after = await repo(tx, a);
      expect(after.count).toBe(0);
      expect(after.list.items).toHaveLength(0);
    });
  });

  it("agrupa não lidas pela chave e recomeça depois de lida", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      const [b, c, d] = [
        await createUser(tx),
        await createUser(tx),
        await createUser(tx),
      ];
      const k = "comment_like:x";
      await create(tx, a, "comment_like", { actor: b, group: k });
      await create(tx, a, "comment_like", { actor: c, group: k });
      let { list } = await repo(tx, a);
      expect(list.items).toHaveLength(1);
      expect(list.items[0].actorCount).toBe(2);
      expect(list.items[0].actor?.id).toBe(c);
      await asUser(tx, a, (utx) =>
        createNotificationRepository(utx).markAllRead(),
      );
      await create(tx, a, "comment_like", { actor: d, group: k });
      ({ list } = await repo(tx, a));
      expect(list.items).toHaveLength(2);
    });
  });

  it("no grupo, quem repete a ação não conta de novo nem sobe a linha", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      const b = await createUser(tx);
      const k = "comment_like:y";
      expect(
        await create(tx, a, "comment_like", { actor: b, group: k }),
      ).not.toBeNull();
      expect(
        await create(tx, a, "comment_like", { actor: b, group: k }),
      ).toBeNull();
      const { list } = await repo(tx, a);
      expect(list.items).toHaveLength(1);
      expect(list.items[0].actorCount).toBe(1);
    });
  });

  it("bloquear um do grupo tira só ele da conta; bloquear todos esconde a linha", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      const b = await createUser(tx);
      const c = await createUser(tx);
      const k = "comment_like:z";
      await create(tx, a, "comment_like", { actor: b, group: k });
      await create(tx, a, "comment_like", { actor: c, group: k });
      await tx.insert(blocks).values({ blockerId: a, blockedId: c });
      let r = await repo(tx, a);
      expect(r.count).toBe(1);
      expect(r.list.items[0].actorCount).toBe(1);
      expect(r.list.items[0].actor?.id).toBe(b);
      await tx.insert(blocks).values({ blockerId: b, blockedId: a });
      r = await repo(tx, a);
      expect(r.count).toBe(0);
      expect(r.list.items).toHaveLength(0);
    });
  });

  it("marcar como lida ignora o que a pessoa não vê; cursor incompleto é erro", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      const b = await createUser(tx);
      await create(tx, a, "new_follower", { actor: b });
      await create(tx, a, "moderation_notice");
      await tx.insert(blocks).values({ blockerId: a, blockedId: b });
      await asUser(tx, a, async (utx) => {
        expect(await createNotificationRepository(utx).markAllRead()).toBe(1);
      });
      await expect(
        tx.transaction((sp) =>
          asUser(sp, a, (utx) =>
            utx.execute(
              sql`select * from app.notifications_list(30, now(), null)`,
            ),
          ),
        ),
      ).rejects.toThrow();
    });
  });

  it("recusa ator em tipo de moderação", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      const b = await createUser(tx);
      await expect(
        tx.transaction((sp) =>
          create(sp, a, "moderation_sanction", { actor: b }),
        ),
      ).rejects.toThrow();
    });
  });

  it("pagina por cursor, sem repetir nem pular", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      for (let i = 0; i < 35; i++) await create(tx, a, "moderation_notice");
      await asUser(tx, a, async (utx) => {
        const r = createNotificationRepository(utx);
        const p1 = await r.list();
        expect(p1.items).toHaveLength(30);
        expect(p1.nextCursor).not.toBeNull();
        const p2 = await r.list(p1.nextCursor!);
        expect(p2.items).toHaveLength(5);
        expect(p2.nextCursor).toBeNull();
        const ids = [...p1.items, ...p2.items].map((i) => i.id);
        expect(new Set(ids).size).toBe(35);
      });
    });
  });

  it("limita a contagem a 100 e ignora o que passou de 90 dias", async () => {
    await inRollback(async (tx) => {
      const a = await createUser(tx);
      await tx.execute(
        sql`insert into public.notifications (user_id, type)
            select ${a}::uuid, 'moderation_notice' from generate_series(1, 120)`,
      );
      expect((await repo(tx, a)).count).toBe(100);
      await tx.execute(
        sql`update public.notifications
            set created_at = now() - interval '91 days' where user_id = ${a}::uuid`,
      );
      const old = await repo(tx, a);
      expect(old.count).toBe(0);
      expect(old.list.items).toHaveLength(0);
      // A criação apaga, só desta pessoa, o que passou da retenção.
      await create(tx, a, "moderation_notice");
      const [left] = await tx.execute<{ n: number }>(
        sql`select count(*)::int as n from public.notifications where user_id = ${a}::uuid`,
      );
      expect(left.n).toBe(1);
    });
  });

  it("visitante não lê nem conta", async () => {
    await inRollback(async (tx) => {
      await expectNoAccess(() =>
        tx
          .execute(sql`set local role anon`)
          .then(() => tx.execute(sql`select * from app.notifications_list()`)),
      );
    });
  });
});
