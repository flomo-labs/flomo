import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { createNotificationEmailRepository } from "./notification-email-repository";

// E-mail das notificações essenciais (migration 0094, #828): quem recebe, sem
// reenvio, limites do pedido de seguir, preferência e fechamento ao cliente.
afterAll(closeTestDb);

async function recipient(
  tx: Tx,
  { birthDate = "1990-01-01" }: { birthDate?: string | null } = {},
) {
  const id = await createUser(tx);
  await tx.execute(
    sql`update auth.users set email_confirmed_at = now() where id = ${id}`,
  );
  await tx.execute(
    sql`insert into public.account_privacy (user_id, birth_date)
        values (${id}, ${birthDate}::date)
        on conflict (user_id) do update set birth_date = excluded.birth_date`,
  );
  return id;
}

async function requestFollow(tx: Tx, followee: string) {
  const follower = await createUser(tx);
  await tx.execute(
    sql`update public.profiles set is_private = true where id = ${followee}`,
  );
  await tx.execute(
    sql`insert into public.follows (follower_id, followee_id)
        values (${follower}, ${followee})`,
  );
  return follower;
}

async function asApp<T>(tx: Tx, fn: () => Promise<T>) {
  await tx.execute(
    sql`grant flomo_app to current_user with inherit false, set true`,
  );
  await tx.execute(sql`set local role flomo_app`);
  try {
    return await fn();
  } finally {
    await tx.execute(sql`reset role`);
  }
}

function claim(tx: Tx, user: string | null) {
  return asApp(tx, async () => [
    ...(await tx.execute<{ user_id: string; type: string; source_id: string }>(
      sql`select user_id, type, source_id
          from app.notification_email_claim(200, ${user}::uuid)`,
    )),
  ]);
}

async function pending(tx: Tx, user: string) {
  const [row] = await asApp(tx, () =>
    tx.execute<{ n: number }>(
      sql`select app.notification_email_pending_count(${user}::uuid) as n`,
    ),
  );
  return row.n;
}

describe("e-mail de notificação", () => {
  it("o repositório reserva, libera e descadastra", async () => {
    await inRollback(async (tx) => {
      const user = await recipient(tx);
      await requestFollow(tx, user);
      const repository = createNotificationEmailRepository(tx);
      const mine = async () =>
        (await asApp(tx, () => repository.claim(200))).filter(
          (r) => r.userId === user,
        );
      const [first] = await mine();
      expect(first.type).toBe("follow_request");
      await asApp(tx, () => repository.release(first));
      expect(await mine()).toHaveLength(1);
      await asApp(tx, () => repository.release(first));
      expect(
        await asApp(tx, () => repository.optOutOfFollowRequests(user)),
      ).toBe(true);
      expect(await mine()).toHaveLength(0);
    });
  });

  it("moderação chega sem data de nascimento, a menor e uma única vez", async () => {
    await inRollback(async (tx) => {
      for (const birthDate of [null, "2020-01-01"]) {
        const user = await recipient(tx, { birthDate });
        await tx.execute(
          sql`select app.notification_create(${user}::uuid, 'moderation_notice')`,
        );
        await tx.execute(
          sql`select app.notification_create(${user}::uuid, 'report_outcome')`,
        );
        const sent = await claim(tx, user);
        expect(sent.map((s) => s.type)).toEqual(["moderation_notice"]);
        expect(await claim(tx, user)).toHaveLength(0);
      }
    });
  });

  it("pedido de seguir só para adulto com data informada", async () => {
    await inRollback(async (tx) => {
      for (const [birthDate, expected] of [
        ["1990-01-01", 1],
        ["2020-01-01", 0],
        [null, 0],
      ] as const) {
        const user = await recipient(tx, { birthDate });
        await requestFollow(tx, user);
        expect(await pending(tx, user)).toBe(expected);
      }
    });
  });

  it("um pedido de seguir por pessoa por dia, e a falha libera", async () => {
    await inRollback(async (tx) => {
      const user = await recipient(tx);
      await requestFollow(tx, user);
      await requestFollow(tx, user);
      const [first] = await claim(tx, user);
      expect(first.type).toBe("follow_request");
      expect(await claim(tx, user)).toHaveLength(0);
      await asApp(tx, () =>
        tx.execute(
          sql`select app.notification_email_release(
              ${first.user_id}::uuid, ${first.type}, ${first.source_id}::uuid)`,
        ),
      );
      expect(await claim(tx, user)).toHaveLength(1);
    });
  });

  it("teto de 50 pedidos de seguir por dia, sem segurar a moderação", async () => {
    await inRollback(async (tx) => {
      const user = await recipient(tx);
      await requestFollow(tx, user);
      const other = await createUser(tx);
      await tx.execute(
        sql`insert into public.notification_email_sends (user_id, type, source_id)
            select ${other}::uuid, 'follow_request', gen_random_uuid()
            from generate_series(1, 50)`,
      );
      await tx.execute(
        sql`select app.notification_create(${user}::uuid, 'contest_outcome')`,
      );
      expect(await pending(tx, user)).toBe(1);
      const sent = await claim(tx, user);
      expect(sent.map((s) => s.type)).toEqual(["contest_outcome"]);
    });
  });

  it("desligar o e-mail não depende do canal do app", async () => {
    await inRollback(async (tx) => {
      const user = await recipient(tx);
      await asUser(tx, user, (utx) =>
        utx.execute(
          sql`select app.notification_preference_set('follow_request', false)`,
        ),
      );
      await requestFollow(tx, user);
      expect(await pending(tx, user)).toBe(1);
      await asUser(tx, user, (utx) =>
        utx.execute(
          sql`select app.notification_email_preference_set('follow_request', false)`,
        ),
      );
      expect(await pending(tx, user)).toBe(0);
      const prefs = await asUser(tx, user, (utx) =>
        utx.execute(
          sql`select * from app.notification_email_preferences_get()`,
        ),
      );
      expect([...prefs]).toEqual([{ type: "follow_request", enabled: false }]);
    });
  });

  it("conta banida no Auth e quem saiu dos avisos não recebem o pedido", async () => {
    await inRollback(async (tx) => {
      const banned = await recipient(tx);
      await requestFollow(tx, banned);
      await tx.execute(
        sql`update auth.users set banned_until = now() + interval '1 day'
            where id = ${banned}`,
      );
      expect(await pending(tx, banned)).toBe(0);

      const optedOut = await recipient(tx);
      await requestFollow(tx, optedOut);
      await asApp(tx, () =>
        tx.execute(
          sql`select app.email_announcements_opt_out(${optedOut}::uuid)`,
        ),
      );
      expect(await pending(tx, optedOut)).toBe(0);
      await asUser(tx, optedOut, (utx) =>
        utx.execute(
          sql`select app.notification_email_preference_set('follow_request', true)`,
        ),
      );
      expect(await pending(tx, optedOut)).toBe(1);
    });
  });

  it("o descadastro pelo link desliga o e-mail", async () => {
    await inRollback(async (tx) => {
      const user = await recipient(tx);
      await requestFollow(tx, user);
      const [row] = await asApp(tx, () =>
        tx.execute<{ ok: boolean }>(
          sql`select app.notification_email_opt_out(${user}::uuid) as ok`,
        ),
      );
      expect(row.ok).toBe(true);
      expect(await pending(tx, user)).toBe(0);
    });
  });

  it("recusa tipo fixo e fecha a tabela e o envio para o cliente", async () => {
    await inRollback(async (tx) => {
      const user = await recipient(tx);
      for (const [query, code] of [
        [
          sql`select app.notification_email_preference_set('moderation_notice', false)`,
          "22023",
        ],
        [sql`select * from public.notification_email_sends`, "42501"],
        [sql`select * from app.notification_email_claim(10)`, "42501"],
        [sql`select app.notification_email_opt_out(${user}::uuid)`, "42501"],
      ] as const) {
        await expect(
          asUser(tx, user, (inner) => inner.execute(query)),
        ).rejects.toMatchObject({ cause: { code } });
      }
    });
  });
});
