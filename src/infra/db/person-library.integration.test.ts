import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { listPersonLibrary } from "@/domain/library/person-library";
import { createPersonLibraryRepository } from "./person-library-repository";
import { createProfileRepository } from "./profile-repository";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import {
  accountPrivacy,
  blocks,
  follows,
  profiles,
  ratings,
  titles,
  titleTranslations,
  userTitles,
  watchEvents,
} from "./schema";

// Exercita a migration 0064 (#119): `app.library_of` e o caso de uso
// `listPersonLibrary`, pelo mesmo caminho da borda (repositório dentro do
// `withUser`). Desde a 0066 (#776) quem olha também precisa ter a própria
// biblioteca aberta.
afterAll(closeTestDb);

async function person(tx: Tx, isPrivate = false) {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  const handle = `t${id.replaceAll("-", "").slice(0, 12)}`;
  await tx
    .update(profiles)
    .set({ handle, isPrivate })
    .where(eq(profiles.id, id));
  return { id, handle };
}

// Quem olha, com a própria biblioteca e as notas abertas (reciprocidade, #776).
async function opener(tx: Tx) {
  const p = await person(tx);
  await tx
    .insert(accountPrivacy)
    .values({ userId: p.id, birthDate: anos(30), libraryShowRatings: true });
  return p;
}

function anos(n: number) {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - n);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

async function title(tx: Tx, mediaType: "tv" | "movie", name: string) {
  const [t] = await tx
    .insert(titles)
    .values({ mediaType, originalTitle: name })
    .returning({ id: titles.id });
  await tx
    .insert(titleTranslations)
    .values({
      titleId: t.id,
      locale: "pt-BR",
      title: `${name} PT`,
      posterPath: "/p.jpg",
    });
  return t.id;
}

async function list(tx: Tx, viewer: string, handle: string, input = {}) {
  return asUser(tx, viewer, (u) =>
    listPersonLibrary(
      {
        profiles: createProfileRepository(u),
        personLibrary: createPersonLibraryRepository(u),
      },
      { id: viewer },
      { handle, ...input },
    ),
  );
}

describe("biblioteca de outra pessoa", () => {
  it("lista só o que não está oculto, com filtros e sem nota por padrão", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const viewer = await opener(tx);
      await tx
        .insert(accountPrivacy)
        .values({ userId: owner.id, birthDate: anos(30) });
      const serie = await title(tx, "tv", "Serie");
      const filme = await title(tx, "movie", "Filme");
      const oculto = await title(tx, "movie", "Oculto");
      await tx.insert(userTitles).values([
        { userId: owner.id, titleId: serie, status: "watching" },
        { userId: owner.id, titleId: filme, status: "watched" },
        { userId: owner.id, titleId: oculto, status: "watched", hidden: true },
      ]);
      await tx
        .insert(ratings)
        .values({ userId: owner.id, titleId: filme, halfStars: 9 });

      const all = await list(tx, viewer.id, owner.handle);
      expect(all.ok && all.value.visible && all.value.ratingsVisible).toBe(
        false,
      );
      const items = all.ok && all.value.visible ? all.value.items : [];
      expect(items.map((i) => i.title).sort()).toEqual([
        "Filme PT",
        "Serie PT",
      ]);
      expect(items.every((i) => i.halfStars === null)).toBe(true);

      const movies = await list(tx, viewer.id, owner.handle, {
        mediaType: "movie",
      });
      expect(
        movies.ok && movies.value.visible && movies.value.items,
      ).toHaveLength(1);
      const watching = await list(tx, viewer.id, owner.handle, {
        status: "watching",
      });
      expect(
        watching.ok && watching.value.visible && watching.value.items[0].title,
      ).toBe("Serie PT");
    }));

  it("com as notas ligadas, a nota do filme aparece", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const viewer = await opener(tx);
      await tx.insert(accountPrivacy).values({
        userId: owner.id,
        birthDate: anos(30),
        libraryShowRatings: true,
      });
      const filme = await title(tx, "movie", "Filme");
      await tx
        .insert(userTitles)
        .values({ userId: owner.id, titleId: filme, status: "watched" });
      await tx
        .insert(ratings)
        .values({ userId: owner.id, titleId: filme, halfStars: 9 });
      const r = await list(tx, viewer.id, owner.handle);
      expect(r.ok && r.value.visible && r.value.items[0].halfStars).toBe(9);
    }));

  it("reciprocidade: quem fechou a própria biblioteca não vê a de ninguém", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const viewer = await person(tx);
      await tx.insert(accountPrivacy).values([
        { userId: owner.id, birthDate: anos(30) },
        { userId: viewer.id, birthDate: anos(30), libraryOpen: false },
      ]);
      const r = await list(tx, viewer.id, owner.handle);
      expect(r).toEqual({ ok: true, value: { visible: false } });
    }));

  it("fechada (idade, escolha, privado, bloqueio): visible false, sem dizer o motivo", () =>
    inRollback(async (tx) => {
      const undated = await person(tx);
      const closed = await person(tx);
      const priv = await person(tx, true);
      const blocker = await person(tx);
      const viewer = await opener(tx);
      await tx.insert(accountPrivacy).values([
        { userId: closed.id, birthDate: anos(30), libraryOpen: false },
        { userId: priv.id, birthDate: anos(30) },
        { userId: blocker.id, birthDate: anos(30) },
      ]);
      await tx
        .insert(blocks)
        .values({ blockerId: blocker.id, blockedId: viewer.id });
      const filme = await title(tx, "movie", "Filme");
      for (const o of [undated, closed, priv]) {
        await tx
          .insert(userTitles)
          .values({ userId: o.id, titleId: filme, status: "watched" });
      }
      for (const o of [undated, closed, priv]) {
        expect(await list(tx, viewer.id, o.handle)).toEqual({
          ok: true,
          value: { visible: false },
        });
      }
      // Quem bloqueou o espectador não existe para ele.
      const b = await list(tx, viewer.id, blocker.handle);
      expect(b.ok).toBe(false);
    }));

  it("perfil privado com seguidor aceito: aberta", () =>
    inRollback(async (tx) => {
      const owner = await person(tx, true);
      const viewer = await opener(tx);
      await tx
        .insert(accountPrivacy)
        .values({ userId: owner.id, birthDate: anos(30) });
      const filme = await title(tx, "movie", "Filme");
      await tx
        .insert(userTitles)
        .values({ userId: owner.id, titleId: filme, status: "watched" });
      await tx
        .insert(follows)
        .values({ followerId: viewer.id, followeeId: owner.id });
      await tx
        .update(follows)
        .set({ status: "accepted" })
        .where(eq(follows.followerId, viewer.id));
      const r = await list(tx, viewer.id, owner.handle);
      expect(r.ok && r.value.visible && r.value.items).toHaveLength(1);
    }));

  it("pagina por cursor, sem repetir nem pular, na ordem da Biblioteca", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const viewer = await opener(tx);
      await tx
        .insert(accountPrivacy)
        .values({ userId: owner.id, birthDate: anos(30) });
      const ids: string[] = [];
      for (let i = 0; i < 5; i++) {
        const id = await title(tx, "movie", `F${i}`);
        ids.push(id);
        await tx
          .insert(userTitles)
          .values({ userId: owner.id, titleId: id, status: "watched" });
      }
      // F3 foi marcado mais recentemente; os demais não têm marcação.
      await tx.insert(watchEvents).values({
        userId: owner.id,
        titleId: ids[3],
        watchedAtPrecision: "unknown",
        source: "live",
      });
      const seen: string[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < 5; page++) {
        const r = await list(tx, viewer.id, owner.handle, { limit: 2, cursor });
        if (!r.ok || !r.value.visible) throw new Error("fechada");
        seen.push(...r.value.items.map((i) => i.titleId));
        if (!r.value.nextCursor) break;
        cursor = r.value.nextCursor;
      }
      expect(seen).toHaveLength(5);
      expect(new Set(seen).size).toBe(5);
      expect(seen[0]).toBe(ids[3]);
    }));

  it("cursor inválido é entrada inválida", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const viewer = await opener(tx);
      const r = await list(tx, viewer.id, owner.handle, { cursor: "lixo" });
      expect(r.ok).toBe(false);
    }));
});
