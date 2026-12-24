import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { Tx } from "./client";
import { createEmailPreferenceRepository } from "./email-preference-repository";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";

// Preferência dos avisos por e-mail na tela (migration 0095, #829).
afterAll(closeTestDb);

async function announcements(tx: Tx, user: string) {
  const [row] = await asUser(tx, user, () =>
    tx.execute<{ enabled: boolean }>(
      sql`select app.email_announcements_preference_get() as enabled`,
    ),
  );
  return row.enabled;
}

function setAnnouncements(tx: Tx, user: string, enabled: boolean) {
  return asUser(tx, user, () =>
    tx.execute(
      sql`select app.email_announcements_preference_set(${enabled}::boolean)`,
    ),
  );
}

async function followRequestRows(tx: Tx, user: string) {
  return [
    ...(await tx.execute<{ enabled: boolean }>(
      sql`select enabled from public.notification_preferences
          where user_id = ${user} and type = 'follow_request'
            and channel = 'email'`,
    )),
  ].map((row) => row.enabled);
}

describe("preferência dos avisos por e-mail", () => {
  it("começa ligada, muda só a própria e nunca liga o pedido de seguir", async () => {
    await inRollback(async (tx) => {
      const user = await createUser(tx);
      const other = await createUser(tx);
      expect(await announcements(tx, user)).toBe(true);

      await setAnnouncements(tx, user, false);
      expect(await announcements(tx, user)).toBe(false);
      expect(await announcements(tx, other)).toBe(true);
      expect(await followRequestRows(tx, user)).toEqual([]);

      await setAnnouncements(tx, user, true);
      expect(await announcements(tx, user)).toBe(true);
      expect(await followRequestRows(tx, user)).toEqual([false]);
    });
  });

  it("religar os avisos não religa o pedido de seguir de quem se descadastrou", async () => {
    await inRollback(async (tx) => {
      const user = await createUser(tx);
      // Como o link de descadastro deixa: só a linha dos avisos.
      await tx.execute(
        sql`insert into public.email_preferences (user_id, announcements)
            values (${user}, false)`,
      );
      await setAnnouncements(tx, user, true);
      expect(await followRequestRows(tx, user)).toEqual([false]);
    });
  });

<<<<<<< Updated upstream
  it("ligar os avisos já ligados não grava nada", async () => {
    await inRollback(async (tx) => {
      const user = await createUser(tx);
      await setAnnouncements(tx, user, true);
      expect(await followRequestRows(tx, user)).toEqual([]);
=======
  it("o repositório lê e grava as duas escolhas", async () => {
    await inRollback(async (tx) => {
      const user = await createUser(tx);
      await asUser(tx, user, async () => {
        const repository = createEmailPreferenceRepository(tx);
        expect(await repository.getAnnouncements()).toBe(true);
        expect(await repository.getFollowRequest()).toBeNull();
        await repository.setFollowRequest(false);
        await repository.setAnnouncements(false);
        expect(await repository.getAnnouncements()).toBe(false);
        expect(await repository.getFollowRequest()).toBe(false);
      });
>>>>>>> Stashed changes
    });
  });

  it("recusa sem sessão", async () => {
    await inRollback(async (tx) => {
      await expect(
        tx.execute(sql`select app.email_announcements_preference_get()`),
      ).rejects.toThrow();
    });
  });
});
