import { afterAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getStoryCard } from "@/domain/story/get-story-card";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import {
  episodes,
  profiles,
  ratings,
  seasons,
  titles,
  titleTranslations,
  watchEvents,
} from "./schema";
import { createStoryRepository } from "./story-repository";

// Imagem do story (#956) pelo mesmo caminho da rota (repositório dentro do
// `withUser`): só o histórico, a nota e o perfil de quem pede.
afterAll(closeTestDb);

async function person(tx: Tx) {
  const id = await createUser(tx, { full_name: "Pessoa de Teste" });
  const handle = `t${id.replaceAll("-", "").slice(0, 12)}`;
  await tx.update(profiles).set({ handle }).where(eq(profiles.id, id));
  return { id, handle };
}

async function catalog(tx: Tx) {
  const [movie, show] = await tx
    .insert(titles)
    .values([
      { mediaType: "movie", originalTitle: "Movie", releaseDate: "2024-11-07" },
      { mediaType: "tv", originalTitle: "Show" },
    ])
    .returning({ id: titles.id });
  await tx.insert(titleTranslations).values({
    titleId: movie.id,
    locale: "pt-BR",
    title: "Filme",
    posterPath: "/p.jpg",
  });
  const [season] = await tx
    .insert(seasons)
    .values({ titleId: show.id, seasonNumber: 2 })
    .returning({ id: seasons.id });
  const [episode] = await tx
    .insert(episodes)
    .values({ seasonId: season.id, episodeNumber: 10, name: "Fim" })
    .returning({ id: episodes.id });
  return { movie: movie.id, show: show.id, episode: episode.id };
}

async function card(tx: Tx, userId: string, input: Record<string, unknown>) {
  return asUser(tx, userId, (t) =>
    getStoryCard(
      { story: createStoryRepository(t), now: () => new Date() },
      { id: userId },
      { model: "holofote", showRating: true, showDate: true, ...input },
    ),
  );
}

describe("imagem do story", () => {
  it("monta filme e episódio com o histórico e a nota de quem pede", async () => {
    await inRollback(async (tx) => {
      const me = await person(tx);
      const ids = await catalog(tx);
      await tx.insert(watchEvents).values([
        {
          userId: me.id,
          titleId: ids.movie,
          watchedAt: new Date("2024-03-05T12:00:00Z"),
          watchedAtPrecision: "day",
          source: "live",
        },
        {
          userId: me.id,
          titleId: ids.show,
          episodeId: ids.episode,
          watchedAtPrecision: "unknown",
          source: "live",
        },
      ]);
      await tx
        .insert(ratings)
        .values({ userId: me.id, titleId: ids.movie, halfStars: 9 });

      expect(await card(tx, me.id, { titleId: ids.movie })).toMatchObject({
        ok: true,
        value: {
          title: "Filme",
          year: "2024",
          posterPath: "/p.jpg",
          halfStars: 9,
          watchedLabel: "5 mar. 2024",
          profile: { handle: me.handle },
        },
      });
      expect(await card(tx, me.id, { episodeId: ids.episode })).toMatchObject({
        ok: true,
        value: {
          title: "Show",
          seasonNumber: 2,
          episodeNumber: 10,
          episodeName: "Fim",
          halfStars: null,
          watchedLabel: null,
        },
      });
    });
  });

  it("não usa o que outra pessoa assistiu", async () => {
    await inRollback(async (tx) => {
      const me = await person(tx);
      const other = await person(tx);
      const ids = await catalog(tx);
      await tx.insert(watchEvents).values({
        userId: other.id,
        titleId: ids.movie,
        watchedAtPrecision: "unknown",
        source: "live",
      });

      expect(await card(tx, me.id, { titleId: ids.movie })).toMatchObject({
        ok: false,
        error: { code: "NOT_WATCHED" },
      });
    });
  });

  it("não trata série como filme", async () => {
    await inRollback(async (tx) => {
      const me = await person(tx);
      const ids = await catalog(tx);
      expect(await card(tx, me.id, { titleId: ids.show })).toMatchObject({
        ok: false,
        error: { code: "NOT_FOUND" },
      });
    });
  });
});
