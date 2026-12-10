import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { profiles } from "./schema";

// Origens aceitas para a URL de avatar (migration 0060, #340).
afterAll(closeTestDb);

const GOOGLE = "https://lh3.googleusercontent.com/a/ACg8ocJ-abc=s96-c";
const BUCKET = `https://${"a".repeat(20)}.supabase.co/storage/v1/object/public/avatars/u1/foto.webp`;

describe("profiles.avatar_url", () => {
  it.each([
    ["foto do Google", GOOGLE],
    ["foto no bucket avatars", BUCKET],
  ])("aceita %s", (_nome, url) =>
    inRollback(async (tx) => {
      const id = await createUser(tx);
      await asUser(tx, id, (utx) =>
        utx.update(profiles).set({ avatarUrl: url }).where(eq(profiles.id, id)),
      );
      const [row] = await tx.select().from(profiles).where(eq(profiles.id, id));
      expect(row.avatarUrl).toBe(url);
    }),
  );

  it.each([
    "http://lh3.googleusercontent.com/a/x",
    "https://exemplo.test/foto.png",
    "https://lh3.googleusercontent.com.evil.test/a/x",
    "javascript:alert(1)",
    "https://lh3.googleusercontent.com/a/x?y=<script>",
    `https://${"a".repeat(20)}.supabase.co/storage/v1/object/public/outro/x.webp`,
    `${GOOGLE}${"a".repeat(500)}`,
  ])("recusa %s", (url) =>
    inRollback(async (tx) => {
      const id = await createUser(tx);
      await expect(
        asUser(tx, id, (utx) =>
          utx.transaction((sp) =>
            sp
              .update(profiles)
              .set({ avatarUrl: url })
              .where(eq(profiles.id, id)),
          ),
        ),
      ).rejects.toThrow();
    }),
  );

  it("cadastro com foto do Google guarda a URL", () =>
    inRollback(async (tx) => {
      const id = await createUser(tx, { picture: GOOGLE });
      const [row] = await tx.select().from(profiles).where(eq(profiles.id, id));
      expect(row.avatarUrl).toBe(GOOGLE);
    }));

  it("cadastro com endereço de origem desconhecida entra sem foto, sem falhar", () =>
    inRollback(async (tx) => {
      const id = await createUser(tx, {
        avatar_url: "https://exemplo.test/x.png",
      });
      const [row] = await tx.select().from(profiles).where(eq(profiles.id, id));
      expect(row.avatarUrl).toBeNull();
    }));

  it("cadastro com foto de projeto Supabase vinda do cliente entra sem foto", () =>
    inRollback(async (tx) => {
      const id = await createUser(tx, { avatar_url: BUCKET });
      const [row] = await tx.select().from(profiles).where(eq(profiles.id, id));
      expect(row.avatarUrl).toBeNull();
    }));

  it("app.avatar_url_allowed aceita nulo", () =>
    inRollback(async (tx) => {
      const [r] = await tx.execute<{ ok: boolean }>(
        sql`select app.avatar_url_allowed(null) as ok`,
      );
      expect(r.ok).toBe(true);
    }));
});
