import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import type { NoticeAudience } from "@/domain/email/ports";
import type { Tx } from "./client";
import { createEmailNoticeRepository } from "./email-notice-repository";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";

// Aviso único por e-mail (migration 0085, #783): quem entra, a reserva antes do
// envio, o desfazer, o descadastro, e o fechamento das tabelas ao cliente.
afterAll(closeTestDb);

const NOTICE = "aviso-teste";
const FUTURE = new Date(Date.now() + 86_400_000);

// Uma conta pronta para receber: e-mail confirmado e data de nascimento adulta.
async function eligibleUser(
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

function audience(onlyUserId: string): NoticeAudience {
  return { noticeId: NOTICE, registeredBefore: FUTURE, onlyUserId };
}

async function asApp<T>(tx: Tx, fn: () => Promise<T>) {
  // No Supabase, `postgres` não é superusuário: só vira flomo_app com esta
  // concessão, desfeita junto com a transação do teste.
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

describe("aviso único por e-mail", () => {
  it("só reserva adultos com e-mail confirmado", async () => {
    await inRollback(async (tx) => {
      const adult = await eligibleUser(tx);
      const minor = await eligibleUser(tx, {
        birthDate: new Date(Date.now() - 10 * 365 * 86_400_000)
          .toISOString()
          .slice(0, 10),
      });
      const noBirth = await eligibleUser(tx, { birthDate: null });
      const unconfirmed = await eligibleUser(tx);
      await tx.execute(
        sql`update auth.users set email_confirmed_at = null where id = ${unconfirmed}`,
      );
      const repository = createEmailNoticeRepository(tx);

      await asApp(tx, async () => {
        expect(await repository.countPending(audience(adult))).toBe(1);
        expect(await repository.countPending(audience(minor))).toBe(0);
        expect(await repository.countPending(audience(noBirth))).toBe(0);
        expect(await repository.countPending(audience(unconfirmed))).toBe(0);
      });
    });
  });

  it("não inclui contas criadas depois da data de corte", async () => {
    await inRollback(async (tx) => {
      const id = await eligibleUser(tx);
      const repository = createEmailNoticeRepository(tx);
      await asApp(tx, async () => {
        const past: NoticeAudience = {
          noticeId: NOTICE,
          registeredBefore: new Date("2020-01-01T00:00:00Z"),
          onlyUserId: id,
        };
        expect(await repository.countPending(past)).toBe(0);
      });
    });
  });

  it("reserva uma única vez e desfaz a reserva de quem falhou", async () => {
    await inRollback(async (tx) => {
      const id = await eligibleUser(tx);
      const repository = createEmailNoticeRepository(tx);
      await asApp(tx, async () => {
        const first = await repository.claim(audience(id), 10);
        expect(first).toHaveLength(1);
        expect(first[0].userId).toBe(id);
        expect(first[0].email).toContain("@");
        // Nova execução: ninguém a reservar, não há reenvio.
        expect(await repository.claim(audience(id), 10)).toHaveLength(0);
        expect(await repository.countPending(audience(id))).toBe(0);

        await repository.release(NOTICE, id);
        expect(await repository.countPending(audience(id))).toBe(1);
        expect(await repository.claim(audience(id), 10)).toHaveLength(1);
      });
    });
  });

  it("respeita o descadastro e devolve falso para conta que não existe", async () => {
    await inRollback(async (tx) => {
      const id = await eligibleUser(tx);
      const repository = createEmailNoticeRepository(tx);
      await asApp(tx, async () => {
        expect(await repository.optOutOfAnnouncements(id)).toBe(true);
        // Repetir não muda nada.
        expect(await repository.optOutOfAnnouncements(id)).toBe(true);
        expect(await repository.countPending(audience(id))).toBe(0);
        expect(
          await repository.optOutOfAnnouncements(
            "00000000-0000-4000-8000-000000000000",
          ),
        ).toBe(false);
      });
    });
  });

  it("fecha tabelas e funções para o cliente", async () => {
    await inRollback(async (tx) => {
      const id = await eligibleUser(tx);
      // Cada recusa sai do `asUser`, que desfaz o savepoint: o erro aborta a
      // transação se ficar dentro.
      for (const query of [
        sql`select * from public.email_notice_sends`,
        sql`select * from public.email_preferences`,
        sql`select app.email_announcements_opt_out(${id}::uuid)`,
      ]) {
        await expect(
          asUser(tx, id, (inner) => inner.execute(query)),
        ).rejects.toMatchObject({ cause: { code: "42501" } });
      }
    });
  });

  it("apagar a conta apaga a preferência e os registros", async () => {
    await inRollback(async (tx) => {
      const id = await eligibleUser(tx);
      const repository = createEmailNoticeRepository(tx);
      await asApp(tx, async () => {
        await repository.claim(audience(id), 10);
        await repository.optOutOfAnnouncements(id);
      });
      await tx.execute(sql`delete from public.profiles where id = ${id}`);
      const [row] = await tx.execute<{ n: number }>(
        sql`select (select count(*) from public.email_notice_sends where user_id = ${id})
          + (select count(*) from public.email_preferences where user_id = ${id}) as n`,
      );
      expect(Number(row.n)).toBe(0);
    });
  });
});
