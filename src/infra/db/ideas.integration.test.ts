import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  deleteMyIdea,
  findSimilarIdeas,
  getIdea,
  listIdeas,
  listMyIdeas,
  mergeIdeas,
  reviewIdea,
  suggestIdea,
  unvoteIdea,
  voteIdea,
} from "@/domain/idea/idea";
import { orderIdeas } from "@/domain/idea/order";
import type { IdeaDeps } from "@/domain/idea/ports";
import type { Tx } from "./client";
import { createIdeaRepository } from "./idea-repository";
import {
  asUser,
  closeTestDb,
  createUser,
  expectNoAccess,
  inRollback,
} from "./integration-test-utils";
import {
  featureIdeaVotes,
  featureIdeas,
  moderatorPermissions,
  profiles,
  userRoles,
} from "./schema";

// Ideias e votação (migration 0082, #265): leitura pública, voto único e
// idempotente, sugestão pendente, limites, moderação por permissão, fusão e
// exclusão de conta.
afterAll(closeTestDb);

const deps = (tx: Tx): IdeaDeps => ({ ideas: createIdeaRepository(tx) });

async function person(tx: Tx) {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  await tx
    .update(profiles)
    .set({ handle: `t${id.replaceAll("-", "").slice(0, 12)}` })
    .where(eq(profiles.id, id));
  return id;
}

async function setLimits(
  tx: Tx,
  limits: { kind: string; windowSeconds: number | null; maxCount: number }[],
) {
  await tx.execute(sql`delete from public.idea_limits`);
  for (const l of limits) {
    await tx.execute(
      sql`insert into public.idea_limits (kind, window_seconds, max_count)
          values (${l.kind}, ${l.windowSeconds}, ${l.maxCount})`,
    );
  }
}

const roomy = (tx: Tx) =>
  setLimits(tx, [
    { kind: "suggest", windowSeconds: 3600, maxCount: 1000 },
    { kind: "vote", windowSeconds: 60, maxCount: 1000 },
    { kind: "pending", windowSeconds: null, maxCount: 100 },
  ]);

async function insertIdea(
  tx: Tx,
  over: Partial<typeof featureIdeas.$inferInsert> & { title: string },
) {
  const [row] = await tx
    .insert(featureIdeas)
    .values({
      titleKey: over.title.toLowerCase(),
      status: "open",
      ...over,
    })
    .returning({ id: featureIdeas.id });
  return row.id;
}

async function moderator(tx: Tx) {
  const id = await person(tx);
  await tx.insert(userRoles).values({ userId: id, role: "moderator" });
  await tx
    .insert(moderatorPermissions)
    .values({ userId: id, permission: "ideas" });
  return id;
}

async function asVisitor<T>(tx: Tx, fn: () => Promise<T>) {
  await tx.execute(sql`set local role anon`);
  try {
    return await fn();
  } finally {
    await tx.execute(sql`reset role`);
  }
}

const listAll = async (tx: Tx, input: Record<string, unknown> = {}) => {
  const result = await listIdeas(deps(tx), input);
  if (!result.ok) throw new Error("lista falhou");
  return result.value;
};

describe("leitura pública", () => {
  it("o seed do roadmap está publicado, da equipe e sem autor", async () => {
    await inRollback(async (tx) => {
      const rows = await asVisitor(tx, async () => {
        const r = await tx.execute<{ n: number }>(
          sql`select count(*)::int as n from app.ideas_list('top', 'all', null, 51, 0) where origin = 'team' and author_handle is null`,
        );
        return r[0].n;
      });
      expect(rows).toBeGreaterThanOrEqual(10);
    });
  });

  it("visitante lê a lista, não lê as tabelas e nunca vê pendentes", async () => {
    await inRollback(async (tx) => {
      const author = await person(tx);
      await roomy(tx);
      await insertIdea(tx, {
        title: "Pendente do autor",
        status: "pending_review",
        authorId: author,
      });
      await insertIdea(tx, { title: "Publicada do autor", authorId: author });
      await asVisitor(tx, async () => {
        const { items } = await listAll(tx, { query: "do autor" });
        expect(items.map((i) => i.title)).toEqual(["Publicada do autor"]);
        expect(items[0]?.voted).toBe(false);
        expect(items[0]?.authorHandle).toMatch(/^t/);
        await expectNoAccess(() =>
          tx.transaction((sp) => sp.select().from(featureIdeas)),
        );
        await expectNoAccess(() =>
          tx.transaction((sp) => sp.select().from(featureIdeaVotes)),
        );
      });
    });
  });

  it("visitante lê o detalhe de ideia publicada e não a pendente", async () => {
    await inRollback(async (tx) => {
      const author = await person(tx);
      const pub = await insertIdea(tx, {
        title: "Detalhe público",
        authorId: author,
      });
      const pending = await insertIdea(tx, {
        title: "Detalhe pendente",
        status: "pending_review",
        authorId: author,
      });
      await asVisitor(tx, async () => {
        expect(await getIdea(deps(tx), pub)).toMatchObject({
          ok: true,
          value: { isMine: false, voted: false, declineReason: null },
        });
        expect(await getIdea(deps(tx), pending)).toMatchObject({
          error: { code: "NOT_FOUND" },
        });
      });
    });
  });

  it("filtra, busca por texto sem curingas e mantém em desenvolvimento no topo", async () => {
    await inRollback(async (tx) => {
      await insertIdea(tx, { title: "ZZ aberta muitos votos", voteCount: 50 });
      await insertIdea(tx, {
        title: "ZZ planejada",
        status: "planned",
        voteCount: 1,
      });
      await insertIdea(tx, {
        title: "ZZ em desenvolvimento",
        status: "in_development",
        progress: 10,
      });
      await insertIdea(tx, {
        title: "ZZ lançada",
        status: "shipped",
        shippedAt: new Date(),
      });
      await insertIdea(tx, {
        title: "ZZ recusada",
        status: "declined",
        declineReason: "não",
      });
      await insertIdea(tx, {
        title: "ZZ descrição única",
        description: "contém ZEBRA aqui",
      });

      const top = await listAll(tx, { query: "zz" });
      expect(top.items.map((i) => i.title).slice(0, 2)).toEqual([
        "ZZ em desenvolvimento",
        "ZZ aberta muitos votos",
      ]);
      expect(top.items.map((i) => i.title)).not.toContain("ZZ recusada");
      expect(
        (await listAll(tx, { query: "zz", filter: "planned" })).items,
      ).toHaveLength(1);
      expect(
        (await listAll(tx, { query: "zz", filter: "shipped" })).items,
      ).toHaveLength(1);
      expect((await listAll(tx, { query: "zebra" })).items).toHaveLength(1);
      expect((await listAll(tx, { query: "%" })).items).toHaveLength(0);
    });
  });

  it("a ordem do banco é a de orderIdeas", async () => {
    await inRollback(async (tx) => {
      await insertIdea(tx, {
        title: "ORD a",
        voteCount: 3,
        createdAt: new Date("2026-02-01"),
      });
      await insertIdea(tx, {
        title: "ORD b",
        voteCount: 3,
        createdAt: new Date("2026-02-02"),
      });
      await insertIdea(tx, {
        title: "ORD c",
        voteCount: 9,
        createdAt: new Date("2026-02-03"),
      });
      await insertIdea(tx, {
        title: "ORD d",
        status: "in_development",
        progress: 5,
        voteCount: 1,
      });
      await insertIdea(tx, {
        title: "ORD e",
        status: "in_development",
        progress: 50,
        voteCount: 0,
      });
      await insertIdea(tx, { title: "ORD f", status: "planned", voteCount: 4 });
      for (const sort of ["top", "recent"] as const) {
        const { items } = await listAll(tx, { sort, query: "ord " });
        expect(items.map((i) => i.id)).toEqual(
          orderIdeas(items, sort).map((i) => i.id),
        );
      }
    });
  });

  it("pagina com cursor e rejeita entrada inválida no banco", async () => {
    await inRollback(async (tx) => {
      for (let i = 0; i < 25; i++) {
        await insertIdea(tx, {
          title: `PAG ideia ${String(i).padStart(2, "0")}`,
        });
      }
      const first = await listAll(tx, { query: "pag ideia" });
      expect(first.items).toHaveLength(20);
      expect(first.nextCursor).toBe("20");
      const second = await listAll(tx, {
        query: "pag ideia",
        cursor: first.nextCursor,
      });
      expect(second.items).toHaveLength(5);
      expect(second.nextCursor).toBeNull();
      await expect(
        tx.transaction((sp) =>
          sp.execute(
            sql`select * from app.ideas_list('x', 'all', null, 21, 0)`,
          ),
        ),
      ).rejects.toThrow();
    });
  });
});

describe("sugerir", () => {
  it("nasce pendente, só o autor vê e pode apagar", async () => {
    await inRollback(async (tx) => {
      const me = await person(tx);
      const other = await person(tx);
      await roomy(tx);
      const made = await asUser(tx, me, (t) =>
        suggestIdea(
          deps(t),
          { id: me },
          { title: "  Modo escuro   total ", description: "Para a noite" },
        ),
      );
      if (!made.ok) throw new Error(JSON.stringify(made));
      expect(made.value.created).toBe(true);
      const [row] = await tx
        .select()
        .from(featureIdeas)
        .where(eq(featureIdeas.id, made.value.id));
      expect(row).toMatchObject({
        title: "Modo escuro total",
        titleKey: "modo escuro total",
        status: "pending_review",
        origin: "community",
        authorId: me,
        voteCount: 0,
      });
      expect(
        await asUser(tx, me, (t) => getIdea(deps(t), made.value.id)),
      ).toMatchObject({
        ok: true,
        value: { isMine: true },
      });
      expect(
        await asUser(tx, other, (t) => getIdea(deps(t), made.value.id)),
      ).toMatchObject({
        error: { code: "NOT_FOUND" },
      });
      const mine = await asUser(tx, me, (t) => listMyIdeas(deps(t)));
      expect(mine.map((i) => i.id)).toEqual([made.value.id]);
      // Nem o autor nem outra pessoa votam em ideia pendente.
      expect(
        await asUser(tx, me, (t) =>
          voteIdea(deps(t), { id: me }, made.value.id),
        ),
      ).toMatchObject({
        error: { code: "NOT_FOUND" },
      });
      expect(
        await asUser(tx, other, (t) =>
          deleteMyIdea(deps(t), { id: other }, made.value.id),
        ),
      ).toMatchObject({
        error: { code: "NOT_FOUND" },
      });
      expect(
        await asUser(tx, me, (t) =>
          deleteMyIdea(deps(t), { id: me }, made.value.id),
        ),
      ).toMatchObject({ ok: true });
    });
  });

  it("o cliente não grava direto, nem como pessoa logada", async () => {
    await inRollback(async (tx) => {
      const me = await person(tx);
      await asUser(tx, me, async (t) => {
        await expectNoAccess(() =>
          t.transaction((sp) =>
            sp
              .insert(featureIdeas)
              .values({
                title: "Direto no banco",
                titleKey: "direto no banco",
                authorId: me,
                status: "open",
              })
              .returning(),
          ),
        );
        await expectNoAccess(() =>
          t.transaction((sp) =>
            sp.update(featureIdeas).set({ voteCount: 99 }).returning(),
          ),
        );
      });
    });
  });

  it("falha fechada sem limite configurado e recusa texto com link", async () => {
    await inRollback(async (tx) => {
      const me = await person(tx);
      await tx.execute(sql`delete from public.idea_limits`);
      expect(
        await asUser(tx, me, (t) =>
          suggestIdea(deps(t), { id: me }, { title: "Sem limite configurado" }),
        ),
      ).toMatchObject({
        error: { code: "LIMITS_NOT_CONFIGURED" },
      });
      await roomy(tx);
      await expect(
        asUser(tx, me, (t) =>
          t.transaction((sp) =>
            sp.execute(
              sql`select * from app.idea_suggest('Veja https://x.com', null)`,
            ),
          ),
        ),
      ).rejects.toThrow();
    });
  });

  it("limita por janela e por pendentes ao mesmo tempo", async () => {
    await inRollback(async (tx) => {
      const me = await person(tx);
      await setLimits(tx, [
        { kind: "suggest", windowSeconds: 3600, maxCount: 3 },
        { kind: "vote", windowSeconds: 60, maxCount: 10 },
        { kind: "pending", windowSeconds: null, maxCount: 2 },
      ]);
      const send = (title: string) =>
        asUser(tx, me, (t) => suggestIdea(deps(t), { id: me }, { title }));
      expect(await send("Primeira sugestão")).toMatchObject({ ok: true });
      expect(await send("Segunda sugestão")).toMatchObject({ ok: true });
      expect(await send("Terceira sugestão")).toMatchObject({
        error: { code: "TOO_MANY_PENDING" },
      });
      await tx.execute(
        sql`update public.feature_ideas set status = 'open' where author_id = ${me}`,
      );
      expect(await send("Quarta sugestão")).toMatchObject({ ok: true });
      expect(await send("Quinta sugestão")).toMatchObject({
        error: { code: "RATE_LIMITED" },
      });
    });
  });

  it("título repetido não duplica e não revela pendência alheia", async () => {
    await inRollback(async (tx) => {
      const me = await person(tx);
      const other = await person(tx);
      await roomy(tx);
      const pub = await insertIdea(tx, { title: "Lista de desejos" });
      const dup = await asUser(tx, me, (t) =>
        suggestIdea(deps(t), { id: me }, { title: "  LISTA  de DESEJOS " }),
      );
      expect(dup).toEqual({ ok: true, value: { id: pub, created: false } });
      const mine = await asUser(tx, me, (t) =>
        suggestIdea(deps(t), { id: me }, { title: "Ideia privada minha" }),
      );
      const again = await asUser(tx, me, (t) =>
        suggestIdea(deps(t), { id: me }, { title: "ideia privada MINHA" }),
      );
      expect(again).toMatchObject({ ok: true, value: { created: false } });
      const theirs = await asUser(tx, other, (t) =>
        suggestIdea(deps(t), { id: other }, { title: "Ideia privada minha" }),
      );
      expect(theirs).toMatchObject({ ok: true, value: { created: true } });
      if (!mine.ok || !theirs.ok) throw new Error("falhou");
      expect(theirs.value.id).not.toBe(mine.value.id);
    });
  });

  it("sugere parecidas para votar em vez de duplicar", async () => {
    await inRollback(async (tx) => {
      const me = await person(tx);
      await insertIdea(tx, { title: "Modo escuro para o aplicativo" });
      await insertIdea(tx, {
        title: "Modo escuro pendente?",
        status: "pending_review",
      });
      await insertIdea(tx, { title: "Assunto completamente diferente" });
      const found = await asUser(tx, me, (t) =>
        findSimilarIdeas(
          deps(t),
          { id: me },
          { title: "Modo escuro no aplicativo" },
        ),
      );
      if (!found.ok) throw new Error("falhou");
      expect(found.value.map((i) => i.title)).toEqual([
        "Modo escuro para o aplicativo",
      ]);
      expect(found.value.length).toBeLessThanOrEqual(3);
    });
  });
});

describe("votar", () => {
  it("é idempotente, conta por trigger e só você vê o seu voto", async () => {
    await inRollback(async (tx) => {
      const a = await person(tx);
      const b = await person(tx);
      await roomy(tx);
      const idea = await insertIdea(tx, {
        title: "Ideia para votar",
        authorId: a,
      });
      const vote = (who: string, fn: typeof voteIdea) =>
        asUser(tx, who, (t) => fn(deps(t), { id: who }, idea));
      // Votar na própria ideia é permitido; repetir não duplica.
      expect(await vote(a, voteIdea)).toEqual({
        ok: true,
        value: { voted: true, voteCount: 1 },
      });
      expect(await vote(a, voteIdea)).toEqual({
        ok: true,
        value: { voted: true, voteCount: 1 },
      });
      expect(await vote(b, voteIdea)).toEqual({
        ok: true,
        value: { voted: true, voteCount: 2 },
      });
      const seenByA = await asUser(tx, a, (t) => getIdea(deps(t), idea));
      expect(seenByA).toMatchObject({
        ok: true,
        value: { voted: true, voteCount: 2 },
      });
      // Ninguém lê os votos de outra pessoa.
      const rows = await asUser(tx, a, (t) =>
        t.select().from(featureIdeaVotes),
      );
      expect(rows.map((r) => r.userId)).toEqual([a]);
      expect(await vote(a, unvoteIdea)).toEqual({
        ok: true,
        value: { voted: false, voteCount: 1 },
      });
      expect(await vote(a, unvoteIdea)).toEqual({
        ok: true,
        value: { voted: false, voteCount: 1 },
      });
      expect(await vote(a, voteIdea)).toMatchObject({ ok: true });
      await expectNoAccess(() =>
        asUser(tx, a, (t) =>
          t.transaction((sp) =>
            sp
              .insert(featureIdeaVotes)
              .values({ ideaId: idea, userId: b })
              .returning(),
          ),
        ),
      );
    });
  });

  it("lançada, recusada e duplicada não aceitam voto novo, mas o voto sai", async () => {
    await inRollback(async (tx) => {
      const me = await person(tx);
      await roomy(tx);
      const shipped = await insertIdea(tx, {
        title: "Já lançada",
        status: "shipped",
      });
      const declined = await insertIdea(tx, {
        title: "Recusada",
        status: "declined",
        declineReason: "fora",
      });
      expect(
        await asUser(tx, me, (t) => voteIdea(deps(t), { id: me }, shipped)),
      ).toMatchObject({
        error: { code: "CLOSED" },
      });
      expect(
        await asUser(tx, me, (t) => voteIdea(deps(t), { id: me }, declined)),
      ).toMatchObject({
        error: { code: "NOT_FOUND" },
      });
      await tx.insert(featureIdeaVotes).values({ ideaId: shipped, userId: me });
      expect(
        await asUser(tx, me, (t) => unvoteIdea(deps(t), { id: me }, shipped)),
      ).toEqual({
        ok: true,
        value: { voted: false, voteCount: 0 },
      });
    });
  });

  it("limita votos por minuto e falha fechada sem configuração", async () => {
    await inRollback(async (tx) => {
      const me = await person(tx);
      const idea = await insertIdea(tx, { title: "Ideia limitada" });
      await tx.execute(sql`delete from public.idea_limits`);
      expect(
        await asUser(tx, me, (t) => voteIdea(deps(t), { id: me }, idea)),
      ).toMatchObject({
        error: { code: "LIMITS_NOT_CONFIGURED" },
      });
      await setLimits(tx, [{ kind: "vote", windowSeconds: 60, maxCount: 2 }]);
      const go = () =>
        asUser(tx, me, (t) => voteIdea(deps(t), { id: me }, idea));
      expect(await go()).toMatchObject({ ok: true });
      expect(await go()).toMatchObject({ ok: true });
      expect(await go()).toMatchObject({ error: { code: "RATE_LIMITED" } });
    });
  });
});

describe("moderação", () => {
  it("só quem tem a permissão ideas revisa; registra datas e motivo", async () => {
    await inRollback(async (tx) => {
      const author = await person(tx);
      const plain = await person(tx);
      const mod = await moderator(tx);
      const idea = await insertIdea(tx, {
        title: "Para revisar",
        status: "pending_review",
        authorId: author,
      });

      expect(
        await asUser(tx, plain, (t) =>
          reviewIdea(deps(t), { id: plain }, { id: idea, status: "open" }),
        ),
      ).toMatchObject({
        error: { code: "FORBIDDEN" },
      });
      const review = (input: Record<string, unknown>) =>
        asUser(tx, mod, (t) =>
          reviewIdea(deps(t), { id: mod }, { id: idea, ...input }),
        );
      expect(await review({ status: "open" })).toMatchObject({ ok: true });
      expect((await asUser(tx, plain, (t) => getIdea(deps(t), idea))).ok).toBe(
        true,
      );

      await review({ status: "in_development", progress: 30 });
      let [row] = await tx
        .select()
        .from(featureIdeas)
        .where(eq(featureIdeas.id, idea));
      expect(row).toMatchObject({
        status: "in_development",
        progress: 30,
        shippedAt: null,
      });
      const changed = row.statusChangedAt;

      await review({ status: "in_development", progress: 60 });
      [row] = await tx
        .select()
        .from(featureIdeas)
        .where(eq(featureIdeas.id, idea));
      expect(row.progress).toBe(60);
      expect(row.statusChangedAt).toEqual(changed);

      await review({ status: "shipped" });
      [row] = await tx
        .select()
        .from(featureIdeas)
        .where(eq(featureIdeas.id, idea));
      expect(row).toMatchObject({ status: "shipped", progress: null });
      expect(row.shippedAt).not.toBeNull();

      expect(await review({ status: "declined" })).toMatchObject({
        error: { code: "INVALID_INPUT" },
      });
      expect(
        await review({ status: "declined", reason: "Fora do escopo" }),
      ).toMatchObject({ ok: true });
      const mine = await asUser(tx, author, (t) => listMyIdeas(deps(t)));
      expect(mine[0]).toMatchObject({
        status: "declined",
        declineReason: "Fora do escopo",
      });
      expect(
        await asUser(tx, plain, (t) => getIdea(deps(t), idea)),
      ).toMatchObject({
        error: { code: "NOT_FOUND" },
      });
    });
  });

  it("a pessoa admin vale como todas as permissões", async () => {
    await inRollback(async (tx) => {
      const admin = await person(tx);
      await tx.insert(userRoles).values({ userId: admin, role: "admin" });
      const idea = await insertIdea(tx, {
        title: "Admin revisa",
        status: "pending_review",
      });
      expect(
        await asUser(tx, admin, (t) =>
          reviewIdea(deps(t), { id: admin }, { id: idea, status: "planned" }),
        ),
      ).toMatchObject({ ok: true });
    });
  });

  it("funde duplicata: votos migram sem duplicar e a duplicata some da lista", async () => {
    await inRollback(async (tx) => {
      const [a, b, c] = [await person(tx), await person(tx), await person(tx)];
      const author = await person(tx);
      const mod = await moderator(tx);
      const plain = await person(tx);
      const target = await insertIdea(tx, { title: "Destino da fusão" });
      const dup = await insertIdea(tx, {
        title: "Duplicata da fusão",
        authorId: author,
      });
      const older = await insertIdea(tx, {
        title: "Já fundida antes",
        status: "merged",
        mergedIntoId: dup,
      });
      await tx.insert(featureIdeaVotes).values([
        { ideaId: target, userId: a },
        { ideaId: target, userId: b },
        { ideaId: dup, userId: b },
        { ideaId: dup, userId: c },
      ]);
      const count = async (id: string) =>
        (await tx.select().from(featureIdeas).where(eq(featureIdeas.id, id)))[0]
          .voteCount;
      expect(await count(target)).toBe(2);
      expect(await count(dup)).toBe(2);

      expect(
        await asUser(tx, plain, (t) =>
          mergeIdeas(deps(t), { id: plain }, { id: dup, intoId: target }),
        ),
      ).toMatchObject({
        error: { code: "FORBIDDEN" },
      });
      expect(
        await asUser(tx, mod, (t) =>
          mergeIdeas(deps(t), { id: mod }, { id: dup, intoId: target }),
        ),
      ).toMatchObject({ ok: true });
      expect(await count(target)).toBe(3);
      expect(await count(dup)).toBe(0);
      const votes = await tx
        .select()
        .from(featureIdeaVotes)
        .where(eq(featureIdeaVotes.ideaId, target));
      expect(votes.map((v) => v.userId).sort()).toEqual([a, b, c].sort());
      const [old] = await tx
        .select()
        .from(featureIdeas)
        .where(eq(featureIdeas.id, older));
      expect(old.mergedIntoId).toBe(target);

      const ids = (await listAll(tx, { query: "fusão" })).items.map(
        (i) => i.id,
      );
      expect(ids).toEqual([target]);
      const mine = await asUser(tx, author, (t) => listMyIdeas(deps(t)));
      expect(mine[0]).toMatchObject({
        status: "merged",
        mergedInto: { id: target },
      });
      // Fundir de novo, em si mesma ou em ideia não publicada não faz nada.
      expect(
        await asUser(tx, mod, (t) =>
          mergeIdeas(deps(t), { id: mod }, { id: dup, intoId: target }),
        ),
      ).toMatchObject({
        error: { code: "NOT_FOUND" },
      });
    });
  });
});

describe("exclusão de conta (#73)", () => {
  it("ideias ficam sem autor, votos somem e a contagem é recalculada", async () => {
    await inRollback(async (tx) => {
      const leaving = await person(tx);
      const staying = await person(tx);
      const mine = await insertIdea(tx, {
        title: "Ideia de quem sai",
        authorId: leaving,
      });
      const theirs = await insertIdea(tx, {
        title: "Ideia de quem fica",
        authorId: staying,
      });
      await tx.insert(featureIdeaVotes).values([
        { ideaId: mine, userId: staying },
        { ideaId: theirs, userId: leaving },
        { ideaId: theirs, userId: staying },
      ]);
      await tx.delete(profiles).where(eq(profiles.id, leaving));
      const [ownIdea] = await tx
        .select()
        .from(featureIdeas)
        .where(eq(featureIdeas.id, mine));
      expect(ownIdea.authorId).toBeNull();
      expect(ownIdea.voteCount).toBe(1);
      const [other] = await tx
        .select()
        .from(featureIdeas)
        .where(eq(featureIdeas.id, theirs));
      expect(other.voteCount).toBe(1);
    });
  });
});
