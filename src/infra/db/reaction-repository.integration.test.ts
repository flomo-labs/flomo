import { afterAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import {
  markEpisodeWatched,
  markMovieWatched,
  unmarkEpisodeWatched,
  unmarkMovieWatched,
} from "@/domain/library/mark-watched";
import {
  addReaction,
  getMyReactions,
  getReactionCounts,
  voteCharacter,
} from "@/domain/reaction/item-reactions";
import { REACTIONS } from "@/contracts/reaction";
import type { ReactionDeps } from "@/domain/reaction/ports";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  expectNoAccess,
  inRollback,
} from "./integration-test-utils";
import { createLibraryRepository } from "./library-repository";
import { createReactionRepository } from "./reaction-repository";
import {
  characterVotes,
  episodes,
  itemReactions,
  seasons,
  titles,
} from "./schema";

// Reações e voto no personagem contra o banco de teste, pelo mesmo caminho da
// borda: repositórios dentro do `withUser`, sob RLS.
afterAll(closeTestDb);

const NOW = new Date("2026-12-08T15:00:00Z");
const VOTE = { personId: "100", personName: "Ana Lima", character: "Clara" };
const CAST = [
  VOTE,
  { personId: "200", personName: "Beto Reis", character: null },
];

async function createCatalog(tx: Tx) {
  // O ambiente pode ter reações e votos reais: os testes contam linhas a
  // partir de zero, dentro da transação (desfeita no fim).
  await tx.execute(sql`delete from public.item_reactions`);
  await tx.execute(sql`delete from public.character_votes`);
  const [series] = await tx
    .insert(titles)
    .values({ mediaType: "tv", originalTitle: "Série" })
    .returning({ id: titles.id });
  const [movie] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: "Filme" })
    .returning({ id: titles.id });
  const [s] = await tx
    .insert(seasons)
    .values({ titleId: series.id, seasonNumber: 1 })
    .returning({ id: seasons.id });
  const [e] = await tx
    .insert(episodes)
    .values({ seasonId: s.id, episodeNumber: 1, airDate: "2020-01-01" })
    .returning({ id: episodes.id });
  return { seriesId: series.id, movieId: movie.id, episodeId: e.id };
}

function run<T>(
  tx: Tx,
  userId: string,
  fn: (
    deps: {
      library: ReturnType<typeof createLibraryRepository>;
      reactions: ReturnType<typeof createReactionRepository>;
      findCast: ReactionDeps["findCast"];
      now: () => Date;
    },
    user: { id: string },
  ) => Promise<T>,
) {
  return asUser(tx, userId, (utx) =>
    fn(
      {
        library: createLibraryRepository(utx),
        reactions: createReactionRepository(utx),
        findCast: async () => CAST,
        now: () => NOW,
      },
      { id: userId },
    ),
  );
}

describe("reações no banco", () => {
  it("episódio: exige visto, aceita várias reações e um voto que se troca", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await createCatalog(tx);
      const target = { episodeId: c.episodeId };

      expect(
        await run(tx, user, (d, u) =>
          addReaction(d, u, { ...target, reaction: "tenso" }),
        ),
      ).toMatchObject({ error: { code: "NOT_WATCHED" } });

      await run(tx, user, (d, u) => markEpisodeWatched(d, u, target));
      for (const reaction of ["tenso", "chocado", "tenso", "amei", "gostei"]) {
        const r = await run(tx, user, (d, u) =>
          addReaction(d, u, { ...target, reaction }),
        );
        expect(r.ok).toBe(true);
      }
      await run(tx, user, (d, u) =>
        voteCharacter(d, u, { ...target, ...VOTE }),
      );
      await run(tx, user, (d, u) =>
        voteCharacter(d, u, {
          ...target,
          personId: "200",
          personName: "Beto Reis",
          character: null,
        }),
      );

      const mine = await run(tx, user, (d, u) => getMyReactions(d, u, target));
      expect(mine).toMatchObject({
        ok: true,
        value: {
          reactions: expect.arrayContaining([
            "tenso",
            "chocado",
            "amei",
            "gostei",
          ]),
          vote: { personId: "200", character: null },
        },
      });
      if (mine.ok) expect(mine.value.reactions).toHaveLength(4);
    }));

  it("filme: o título do alvo vem certo e o voto é um por usuário", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await createCatalog(tx);
      const target = { titleId: c.movieId };
      await run(tx, user, (d, u) => markMovieWatched(d, u, target));
      await run(tx, user, (d, u) =>
        voteCharacter(d, u, { ...target, ...VOTE }),
      );
      await run(tx, user, (d, u) =>
        voteCharacter(d, u, { ...target, ...VOTE }),
      );
      const votes = await tx.select().from(characterVotes);
      expect(votes).toHaveLength(1);
      expect(votes[0]).toMatchObject({ titleId: c.movieId, episodeId: null });
    }));

  it("conta as 12 reações na ordem da lista e recusa id fora dela", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await createCatalog(tx);
      const target = { episodeId: c.episodeId };
      await run(tx, user, (d, u) => markEpisodeWatched(d, u, target));
      for (const reaction of [...REACTIONS].reverse()) {
        const r = await run(tx, user, (d, u) =>
          addReaction(d, u, { ...target, reaction }),
        );
        expect(r.ok).toBe(true);
      }
      const counts = await run(tx, user, (d) =>
        getReactionCounts(d, { id: user }, target),
      );
      expect(counts).toMatchObject({ ok: true });
      if (counts.ok) {
        expect(counts.value.reactions.map((r) => r.reaction)).toEqual([
          ...REACTIONS,
        ]);
      }
      // A constraint do banco continua barrando ids fora da lista.
      await expect(
        tx.execute(
          sql`insert into public.item_reactions (user_id, title_id, episode_id, reaction)
              values (${user}::uuid, ${c.seriesId}::uuid, ${c.episodeId}::uuid, 'adorei')`,
        ),
      ).rejects.toThrow();
    }));

  it("title_id da reação de episódio é o título do episódio", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await createCatalog(tx);
      await run(tx, user, (d, u) =>
        markEpisodeWatched(d, u, { episodeId: c.episodeId }),
      );
      await run(tx, user, (d, u) =>
        addReaction(d, u, { episodeId: c.episodeId, reaction: "triste" }),
      );
      const [row] = await tx.select().from(itemReactions);
      expect(row.titleId).toBe(c.seriesId);
    }));

  it("contagens somam todos os usuários e só são legíveis por quem entrou", () =>
    inRollback(async (tx) => {
      const [a, b] = [await createUser(tx), await createUser(tx)];
      const c = await createCatalog(tx);
      const target = { episodeId: c.episodeId };
      for (const user of [a, b]) {
        await run(tx, user, (d, u) => markEpisodeWatched(d, u, target));
        await run(tx, user, (d, u) =>
          addReaction(d, u, { ...target, reaction: "tenso" }),
        );
        await run(tx, user, (d, u) =>
          voteCharacter(d, u, { ...target, ...VOTE }),
        );
      }
      const counts = await run(tx, a, (d) =>
        getReactionCounts(d, { id: a }, target),
      );
      expect(counts).toEqual({
        ok: true,
        value: {
          reactions: [{ reaction: "tenso", count: 2 }],
          votes: [{ ...VOTE, count: 2 }],
        },
      });
      // Quem não participou do item não recebe contagem nenhuma.
      const c2 = await createUser(tx);
      await run(tx, c2, (d, u) => markEpisodeWatched(d, u, target));
      expect(
        await run(tx, c2, (d) => getReactionCounts(d, { id: c2 }, target)),
      ).toEqual({ ok: true, value: { reactions: [], votes: [] } });
      // Cada um só lê as próprias linhas; sem login, nem as funções.
      const own = await asUser(tx, a, (utx) =>
        utx.select().from(itemReactions),
      );
      expect(own).toHaveLength(1);
      await tx.execute(sql`set local role anon`);
      await expectNoAccess(async () => {
        const rows = await tx.execute(
          sql`select * from app.item_reaction_counts(${c.seriesId}::uuid, ${c.episodeId}::uuid)`,
        );
        return [...rows];
      });
    }));

  it("desmarcar o episódio apaga as reações e o voto", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await createCatalog(tx);
      const target = { episodeId: c.episodeId };
      await run(tx, user, (d, u) => markEpisodeWatched(d, u, target));
      await run(tx, user, (d, u) =>
        addReaction(d, u, { ...target, reaction: "tenso" }),
      );
      await run(tx, user, (d, u) =>
        voteCharacter(d, u, { ...target, ...VOTE }),
      );
      await run(tx, user, (d, u) => unmarkEpisodeWatched(d, u, target));
      expect(await tx.select().from(itemReactions)).toHaveLength(0);
      expect(await tx.select().from(characterVotes)).toHaveLength(0);
    }));

  it("desmarcar o filme apaga as reações só quando não sobra registro", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const c = await createCatalog(tx);
      const target = { titleId: c.movieId };
      await run(tx, user, (d, u) => markMovieWatched(d, u, target));
      await run(tx, user, (d, u) =>
        addReaction(d, u, { ...target, reaction: "emocionado" }),
      );
      await run(tx, user, (d, u) => unmarkMovieWatched(d, u, target));
      expect(await tx.select().from(itemReactions)).toHaveLength(0);
    }));
});
