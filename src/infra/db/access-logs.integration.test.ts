import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { accessLogs } from "./schema";

afterAll(closeTestDb);

type Restricted = { registrosDeAcesso: { ip: string }[] };

describe("registros de acesso", () => {
  it("grava uma vez por IP e hora, e cada pessoa só recebe os seus", async () => {
    await inRollback(async (tx) => {
      const ana = await createUser(tx);
      const bia = await createUser(tx);
      const record = (user: string, ip: string) =>
        asUser(tx, user, (userTx) =>
          userTx.execute(sql`select app.record_access(${ip}::inet)`),
        );
      await record(ana, "203.0.113.1");
      await record(ana, "203.0.113.1");
      await record(bia, "203.0.113.2");

      const rows = await asUser(tx, ana, (userTx) =>
        userTx.execute<{ data: Restricted }>(
          sql`select app.export_my_restricted_data() as data`,
        ),
      );

      expect(rows[0].data.registrosDeAcesso.map((r) => r.ip)).toEqual([
        "203.0.113.1",
      ]);
    });
  });

  it("apaga só o que passou de 6 meses", async () => {
    await inRollback(async (tx) => {
      const userId = await createUser(tx);
      const hourStart = new Date("2026-01-01T00:00:00Z");
      await tx.insert(accessLogs).values([
        {
          userId,
          ip: "203.0.113.1",
          hourStart,
          accessedAt: sql`now() - interval '6 months 1 day'`,
        },
        {
          userId,
          ip: "203.0.113.2",
          hourStart,
          accessedAt: sql`now() - interval '5 months'`,
        },
      ]);

      await tx.execute(sql`select app.purge_access_logs()`);

      // Só os registros desta pessoa: o banco de desenvolvimento já tem outros.
      const left = await tx
        .select({ ip: accessLogs.ip })
        .from(accessLogs)
        .where(eq(accessLogs.userId, userId));
      expect(left.map((r) => r.ip)).toEqual(["203.0.113.2"]);
    });
  });
});
