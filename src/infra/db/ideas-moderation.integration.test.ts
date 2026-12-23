import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { loadIdeaQueue, reorderIdeas } from "@/domain/idea/idea";
import { orderIdeas } from "@/domain/idea/order";
import type { Tx } from "./client";
import { createIdeaRepository } from "./idea-repository";
import {
  asUser,
  closeTestDb,
  createUser,
  expectNoAccess,
  inRollback,
} from "./integration-test-utils";
import { createNotificationRepository } from "./notification-repository";
import {
  featureIdeas,
  moderatorPermissions,
  notifications,
  userRoles,
} from "./schema";

// Gestão de ideias pela moderação (migration 0090, #933): fila, ordem manual e
// aviso a quem sugeriu.
afterAll(closeTestDb);

async function insertIdea(
  tx: Tx,
  title: string,
  over: Partial<typeof featureIdeas.$inferInsert> = {},
) {
  const [row] = await tx
    .insert(featureIdeas)
    .values({
      title,
      titleKey: title.toLowerCase(),
      status: "open",
      ...over,
    })
    .returning({ id: featureIdeas.id });
  return row.id;
}

async function moderator(tx: Tx, permission = "ideas") {
  const id = await createUser(tx);
  await tx.insert(userRoles).values({ userId: id, role: "moderator" });
  await tx.insert(moderatorPermissions).values({ userId: id, permission });
  return id;
}

const queue = (tx: Tx, status: string) =>
  tx.execute<{
    id: string;
    manual_position: number | null;
    merged_into_title: string | null;
  }>(sql`select * from app.ideas_queue(${status}, 101, 0)`);

const reorder = async (tx: Tx, ids: string[]) => {
  const list = ids.length
    ? sql`array[${sql.join(
        ids.map((id) => sql`${id}::uuid`),
        sql`, `,
      )}]`
    : sql`'{}'::uuid[]`;
  const rows = await tx.execute<{ ok: boolean }>(
    sql`select app.idea_reorder(${list}) as ok`,
  );
  return rows[0]?.ok;
};

const publicOrder = async (tx: Tx, sort: "top" | "recent" = "top") =>
  (
    await tx.execute<{ id: string }>(
      sql`select id from app.ideas_list(${sort}, 'all', 'fila', 51, 0)`,
    )
  ).map((r) => r.id);

const review = (tx: Tx, id: string, status: string, reason?: string) =>
  tx.execute(
    sql`select app.idea_review(${id}::uuid, ${status}, null, ${reason ?? null})`,
  );

const noticesOf = (tx: Tx, userId: string) =>
  tx.select().from(notifications).where(eq(notifications.userId, userId));

// Cada tentativa num savepoint: o erro não pode abortar a transação do teste.
const denied = (tx: Tx, run: (sp: Tx) => Promise<unknown[]>) =>
  expectNoAccess(() => tx.transaction((sp) => run(sp as unknown as Tx)));

const positions = (tx: Tx) =>
  tx.execute(sql`select * from public.idea_positions`);

describe("permissão", () => {
  it("sem a permissão ideas não lê a fila nem a ordem, nem reordena", async () => {
    await inRollback(async (tx) => {
      const id = await insertIdea(tx, "FILA sem permissão");
      const others = [await createUser(tx), await moderator(tx, "reports")];
      for (const user of others) {
        await asUser(tx, user, async () => {
          await denied(tx, (sp) => queue(sp, "published"));
          await denied(tx, async (sp) => [await reorder(sp, [id])]);
          await denied(tx, positions);
        });
      }
      await tx.execute(sql`set local role anon`);
      await denied(tx, (sp) => queue(sp, "published"));
      await denied(tx, positions);
      await tx.execute(sql`reset role`);
    });
  });
});

describe("fila", () => {
  it("lista as em análise da mais antiga para a mais nova e as demais por status", async () => {
    await inRollback(async (tx) => {
      const mod = await moderator(tx);
      const newer = await insertIdea(tx, "FILA nova", {
        status: "pending_review",
        createdAt: new Date("2000-01-02"),
      });
      const older = await insertIdea(tx, "FILA velha", {
        status: "pending_review",
        createdAt: new Date("2000-01-01"),
      });
      const target = await insertIdea(tx, "FILA destino");
      const merged = await insertIdea(tx, "FILA fundida", {
        status: "merged",
        mergedIntoId: target,
      });
      await asUser(tx, mod, async () => {
        const pending = (await queue(tx, "pending_review")).map((r) => r.id);
        expect(pending.slice(0, 2)).toEqual([older, newer]);
        const row = (await queue(tx, "merged")).find((r) => r.id === merged);
        expect(row?.merged_into_title).toBe("FILA destino");
        const published = (await queue(tx, "published")).map((r) => r.id);
        expect(published).toContain(target);
        expect(published).not.toContain(older);
      });
    });
  });
});

describe("ordem manual", () => {
  it("vale antes dos votos, mantém as em desenvolvimento primeiro e sai ao lançar", async () => {
    await inRollback(async (tx) => {
      const mod = await moderator(tx);
      const popular = await insertIdea(tx, "FILA popular", { voteCount: 9 });
      const chosen = await insertIdea(tx, "FILA escolhida", { voteCount: 0 });
      const dev = await insertIdea(tx, "FILA em obra", {
        status: "in_development",
        progress: 90,
      });
      const devChosen = await insertIdea(tx, "FILA em obra escolhida", {
        status: "in_development",
        progress: 1,
      });
      await asUser(tx, mod, async () => {
        expect(await reorder(tx, [chosen, devChosen])).toBe(true);
        expect(await publicOrder(tx)).toEqual([
          devChosen,
          dev,
          chosen,
          popular,
        ]);
        const published = await queue(tx, "published");
        expect(published.find((r) => r.id === chosen)?.manual_position).toBe(1);
        // Em `recent`, a ordem manual só vale entre as em desenvolvimento.
        expect((await publicOrder(tx, "recent")).slice(0, 2)).toEqual([
          devChosen,
          dev,
        ]);
        await review(tx, chosen, "shipped");
        const after = await queue(tx, "shipped");
        expect(after.find((r) => r.id === chosen)?.manual_position).toBeNull();
        expect(await reorder(tx, [])).toBe(true);
        expect((await publicOrder(tx))[0]).toBe(dev);
      });
    });
  });

  it("recusa lista repetida ou com ideia fora do ar sem mudar nada", async () => {
    await inRollback(async (tx) => {
      const mod = await moderator(tx);
      const open = await insertIdea(tx, "FILA aberta");
      const pending = await insertIdea(tx, "FILA pendente", {
        status: "pending_review",
      });
      await asUser(tx, mod, async () => {
        await reorder(tx, [open]);
        expect(await reorder(tx, [open, pending])).toBe(false);
        await expect(
          tx.transaction((sp) => reorder(sp as unknown as Tx, [open, open])),
        ).rejects.toThrow();
        const row = (await queue(tx, "open")).find((r) => r.id === open);
        expect(row?.manual_position).toBe(1);
      });
    });
  });
});

describe("aviso a quem sugeriu", () => {
  it("avisa a cada mudança, sem quem moderou, trocando o aviso não lido", async () => {
    await inRollback(async (tx) => {
      const mod = await moderator(tx);
      const author = await createUser(tx);
      const id = await insertIdea(tx, "FILA avisada", {
        authorId: author,
        status: "pending_review",
      });
      await asUser(tx, mod, () => review(tx, id, "open"));
      await asUser(tx, mod, () => review(tx, id, "planned"));
      // Repetir o status não avisa de novo.
      await asUser(tx, mod, () => review(tx, id, "planned"));
      expect(await noticesOf(tx, author)).toMatchObject([
        {
          type: "idea_status",
          actorId: null,
          targetType: "idea_planned",
          targetId: id,
        },
      ]);
      // O que já foi lido fica como histórico.
      await tx
        .update(notifications)
        .set({ readAt: new Date() })
        .where(eq(notifications.userId, author));
      await asUser(tx, mod, () => review(tx, id, "declined", "Fora do escopo"));
      expect(await noticesOf(tx, author)).toHaveLength(2);
    });
  });

  it("avisa na fusão, respeita a preferência e não avisa a própria ação", async () => {
    await inRollback(async (tx) => {
      const mod = await moderator(tx);
      const author = await createUser(tx);
      const quiet = await createUser(tx);
      await asUser(tx, quiet, () =>
        tx.execute(
          sql`select app.notification_preference_set('idea_status', false)`,
        ),
      );
      const target = await insertIdea(tx, "FILA alvo");
      const dup = await insertIdea(tx, "FILA duplicada", { authorId: author });
      const muted = await insertIdea(tx, "FILA silenciada", {
        authorId: quiet,
      });
      const own = await insertIdea(tx, "FILA da moderação", { authorId: mod });
      await asUser(tx, mod, async () => {
        await tx.execute(
          sql`select app.idea_merge(${dup}::uuid, ${target}::uuid)`,
        );
        await review(tx, muted, "planned");
        await review(tx, own, "planned");
      });
      expect(await noticesOf(tx, author)).toMatchObject([
        { targetType: "idea_merged", targetId: dup },
      ]);
      expect(await noticesOf(tx, quiet)).toHaveLength(0);
      expect(await noticesOf(tx, mod)).toHaveLength(0);
    });
  });
});

describe("casos de uso e repositório", () => {
  it("lê a fila na ordem de orderIdeas e devolve a sugestão do aviso", async () => {
    await inRollback(async (tx) => {
      const mod = await moderator(tx);
      const author = await createUser(tx);
      const target = await insertIdea(tx, "FILA destino do aviso");
      const dup = await insertIdea(tx, "FILA sugestão do aviso", {
        authorId: author,
      });
      const chosen = await insertIdea(tx, "FILA da frente");
      await asUser(tx, mod, async () => {
        const deps = { ideas: createIdeaRepository(tx) };
        const user = { id: mod };
        const saved = await reorderIdeas(deps, user, { ids: [chosen] });
        expect(saved.ok).toBe(true);
        const queued = await loadIdeaQueue(deps, user, {
          status: "published",
        });
        if (!queued.ok) throw new Error("fila falhou");
        const { items } = queued.value;
        expect(items.find((i) => i.id === chosen)?.manualPosition).toBe(1);
        expect(items.map((i) => i.id)).toEqual(
          orderIdeas(items, "top").map((i) => i.id),
        );
        await tx.execute(
          sql`select app.idea_merge(${dup}::uuid, ${target}::uuid)`,
        );
      });
      await asUser(tx, author, async () => {
        const notifications = createNotificationRepository(tx);
        expect((await notifications.list()).items).toMatchObject([
          { type: "idea_status", targetType: "idea_merged", targetId: dup },
        ]);
        expect((await notifications.ideaTargets([dup])).get(dup)).toEqual({
          title: "FILA sugestão do aviso",
          declineReason: null,
          mergedIntoTitle: "FILA destino do aviso",
        });
      });
    });
  });
});
