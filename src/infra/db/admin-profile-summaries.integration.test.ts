import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { blocks, profiles, userRoles } from "./schema";

// app.admin_profile_summaries (migration 0045): quem administra vê o resumo
// de qualquer perfil, também privado; a pessoa comum não chama a função.
afterAll(closeTestDb);

describe("app.admin_profile_summaries", () => {
  it("admin vê handle, nome e foto de perfil privado, e só isso", () =>
    inRollback(async (tx) => {
      const adm = await createUser(tx);
      await tx.insert(userRoles).values({ userId: adm, role: "admin" });
      const alvo = await createUser(tx);
      await tx
        .update(profiles)
        .set({
          handle: `t${alvo.replaceAll("-", "").slice(0, 12)}`,
          displayName: "Pessoa Privada",
          bio: "bio que não deve sair",
          avatarUrl: "https://lh3.googleusercontent.com/a/foto",
          isPrivate: true,
        })
        .where(eq(profiles.id, alvo));

      const rows = await asUser(tx, adm, (utx) =>
        utx.execute<Record<string, unknown>>(
          sql`select * from app.admin_profile_summaries(array[${alvo}]::uuid[])`,
        ),
      );
      expect(rows).toHaveLength(1);
      expect(Object.keys(rows[0]).sort()).toEqual([
        "avatar_url",
        "display_name",
        "handle",
        "id",
      ]);
      expect(rows[0].display_name).toBe("Pessoa Privada");
      expect(rows[0].avatar_url).toBe(
        "https://lh3.googleusercontent.com/a/foto",
      );
    }));

  it("pessoa comum recebe erro de permissão", () =>
    inRollback(async (tx) => {
      const comum = await createUser(tx);
      const alvo = await createUser(tx);
      await expect(
        asUser(tx, comum, (utx) =>
          utx.transaction((sp) =>
            sp.execute(
              sql`select * from app.admin_profile_summaries(array[${alvo}]::uuid[])`,
            ),
          ),
        ),
      ).rejects.toSatisfy(
        (e: { code?: string; cause?: { code?: string } }) =>
          (e.cause?.code ?? e.code) === "42501",
      );
    }));

  it("admin também vê quem o bloqueou, e mais de 200 ids são recusados", () =>
    inRollback(async (tx) => {
      const adm = await createUser(tx);
      await tx.insert(userRoles).values({ userId: adm, role: "admin" });
      const alvo = await createUser(tx);
      await tx.insert(blocks).values({ blockerId: alvo, blockedId: adm });

      const rows = await asUser(tx, adm, (utx) =>
        utx.execute(
          sql`select * from app.admin_profile_summaries(array[${alvo}]::uuid[])`,
        ),
      );
      expect(rows).toHaveLength(1);

      await expect(
        asUser(tx, adm, (utx) =>
          utx.transaction((sp) =>
            sp.execute(
              sql`select * from app.admin_profile_summaries(array(select gen_random_uuid() from generate_series(1, 201)))`,
            ),
          ),
        ),
      ).rejects.toSatisfy(
        (e: { code?: string; cause?: { code?: string } }) =>
          (e.cause?.code ?? e.code) === "22023",
      );
    }));
});
