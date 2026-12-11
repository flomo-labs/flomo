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
  episodes,
  follows,
  profiles,
  ratings,
  seasons,
  titles,
  titleTranslations,
  userEpisodeProgress,
  userTitles,
  watchEvents,
} from "./schema";

// Exercita as migrations 0064 e 0067 (#119, #780): `app.library_of` e o caso de uso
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
  await tx.insert(titleTranslations).values({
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
  it("lista só o que não está oculto, com filtros e sem nota quando ela as desligou", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const viewer = await opener(tx);
      await tx.insert(accountPrivacy).values({
        userId: owner.id,
        birthDate: anos(30),
        libraryShowRatings: false,
      });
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

  it("série: só a porcentagem de andamento e se terminou; filme sem andamento", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const viewer = await opener(tx);
      await tx
        .insert(accountPrivacy)
        .values({ userId: owner.id, birthDate: anos(30) });
      const [serie] = await tx
        .insert(titles)
        .values({ mediaType: "tv", originalTitle: "Serie", status: "ended" })
        .returning({ id: titles.id });
      const filme = await title(tx, "movie", "Filme");
      const [regular] = await tx
        .insert(seasons)
        .values({ titleId: serie.id, seasonNumber: 1 })
        .returning({ id: seasons.id });
      const [special] = await tx
        .insert(seasons)
        .values({ titleId: serie.id, seasonNumber: 0 })
        .returning({ id: seasons.id });
      const eps = await tx
        .insert(episodes)
        .values([
          { seasonId: regular.id, episodeNumber: 1, airDate: "2000-01-01" },
          { seasonId: regular.id, episodeNumber: 2, airDate: "2000-01-08" },
          { seasonId: regular.id, episodeNumber: 3, airDate: "2000-01-15" },
          { seasonId: regular.id, episodeNumber: 4, airDate: "2000-01-22" },
          { seasonId: regular.id, episodeNumber: 5, airDate: "2999-01-01" },
          { seasonId: special.id, episodeNumber: 1, airDate: "2000-02-01" },
        ])
        .returning({ id: episodes.id });
      await tx.insert(userEpisodeProgress).values(
        [eps[0], eps[1], eps[5]].map((e) => ({
          userId: owner.id,
          episodeId: e.id,
          titleId: serie.id,
        })),
      );
      await tx.insert(userTitles).values([
        { userId: owner.id, titleId: serie.id, status: "watching" },
        { userId: owner.id, titleId: filme, status: "watched" },
      ]);
      const r = await list(tx, viewer.id, owner.handle);
      const items = r.ok && r.value.visible ? r.value.items : [];
      const tv = items.find((i) => i.titleId === serie.id);
      const movie = items.find((i) => i.titleId === filme);
      // 2 de 4 regulares já lançados (o futuro e os especiais não contam).
      expect(tv?.progressPercent).toBe(50);
      expect(tv?.seriesEnded).toBe(true);
      expect(movie?.progressPercent).toBeNull();
      expect(movie?.seriesEnded).toBe(false);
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

  it("página cheia que é o fim da biblioteca não traz cursor", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const viewer = await opener(tx);
      await tx
        .insert(accountPrivacy)
        .values({ userId: owner.id, birthDate: anos(30) });
      for (let i = 0; i < 4; i++) {
        const id = await title(tx, "movie", `G${i}`);
        await tx
          .insert(userTitles)
          .values({ userId: owner.id, titleId: id, status: "watched" });
      }
      const first = await list(tx, viewer.id, owner.handle, { limit: 2 });
      if (!first.ok || !first.value.visible || !first.value.nextCursor)
        throw new Error("esperava a segunda página");
      const second = await list(tx, viewer.id, owner.handle, {
        limit: 2,
        cursor: first.value.nextCursor,
      });
      expect(
        second.ok && second.value.visible && second.value.items,
      ).toHaveLength(2);
      expect(
        second.ok && second.value.visible && second.value.nextCursor,
      ).toBeNull();
    }));

  it("cursor inválido é entrada inválida", () =>
    inRollback(async (tx) => {
      const owner = await person(tx);
      const viewer = await opener(tx);
      const r = await list(tx, viewer.id, owner.handle, { cursor: "lixo" });
      expect(r.ok).toBe(false);
    }));
});
