import { eq, sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  providerTitle,
  searchPage,
  shelfItems,
  castMembers,
  watchProviders,
} from "@/domain/catalog/test-fakes";
import type { ProviderTitle } from "@/domain/catalog/types";
import { createCatalogStore } from "./catalog-repository";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
  expectNoAccess,
} from "./integration-test-utils";
import {
  episodes,
  externalIds,
  providerPayloads,
  titles,
  userTitles,
} from "./schema";

// Cache do catálogo no banco de desenvolvimento. Usa um provedor fictício
// para não esbarrar em dados do TMDB que já estejam no banco.
afterAll(closeTestDb);

const PROVIDER = "teste";
const EXPIRES = new Date("2030-01-01T00:00:00Z");

describe("catalog store", () => {
  it("grava e lê um título com tradução, gêneros, temporadas e episódios", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      const id = await store.writeTitle(providerTitle(), EXPIRES);

      expect(
        await store.findTitleByRef({ mediaType: "tv", externalId: "1399" }),
      ).toEqual({ id });

      const read = await store.readTitle(id, "pt-BR");
      expect(read).toEqual({
        expiresAt: EXPIRES,
        value: {
          ref: { mediaType: "tv", externalId: "1399" },
          title: {
            id,
            mediaType: "tv",
            title: "A Guerra dos Tronos",
            originalTitle: "Game of Thrones",
            originalLanguage: "en",
            overview: null,
            releaseDate: "2011-04-17",
            runtime: 60,
            status: "ended",
            posterPath: "/poster.jpg",
            backdropPath: null,
            tmdbRating: { average: 8.4, count: 25000 },
            category: "series",
            genres: ["Drama"],
            seasons: [
              {
                id: expect.any(String),
                seasonNumber: 1,
                name: "Temporada 1",
                airDate: "2011-04-17",
                posterPath: null,
                episodeCount: 1,
              },
            ],
          },
        },
      });

      expect(await store.readEpisodes(id, 1)).toEqual([
        {
          id: expect.any(String),
          episodeNumber: 1,
          name: "O Inverno Está Chegando",
          overview: null,
          airDate: "2011-04-17",
          runtime: 62,
          stillPath: "/still1.jpg",
        },
      ]);
      expect(await store.readEpisodes(id, 2)).toBeNull();
      expect(await store.readTitleEpisodes(id)).toMatchObject({
        1: [{ episodeNumber: 1, name: "O Inverno Está Chegando" }],
      });
    }));

  it("sem tradução no idioma pedido, usa o título original", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      const id = await store.writeTitle(providerTitle(), EXPIRES);
      const read = await store.readTitle(id, "en-US");
      expect(read?.value.title.title).toBe("Game of Thrones");
      expect(read?.value.title.posterPath).toBeNull();
    }));

  it("regravar atualiza no lugar: mesmo uuid, mesmos episódios, novo prazo", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      const first = providerTitle();
      const id = await store.writeTitle(first, EXPIRES);
      const [episodeBefore] = (await store.readEpisodes(id, 1))!;

      const later = new Date("2031-01-01T00:00:00Z");
      const second = providerTitle({
        status: "canceled",
        genres: [{ externalId: "10765", name: "Ficção" }],
        seasons: [
          {
            ...first.seasons[0],
            episodes: [
              {
                ...first.seasons[0].episodes[0],
                name: "Novo nome",
                stillPath: "/still-novo.jpg",
              },
              {
                episodeNumber: 2,
                name: "Episódio 2",
                overview: null,
                airDate: null,
                runtime: null,
                stillPath: null,
              },
            ],
          },
        ],
      });
      expect(await store.writeTitle(second, later)).toBe(id);

      const read = await store.readTitle(id, "pt-BR");
      expect(read?.expiresAt).toEqual(later);
      expect(read?.value.title.status).toBe("canceled");
      expect(read?.value.title.genres).toEqual(["Ficção"]);
      const after = (await store.readEpisodes(id, 1))!;
      expect(after.map((e) => e.stillPath)).toEqual(["/still-novo.jpg", null]);
      expect(after.map((e) => [e.id, e.name])).toEqual([
        [episodeBefore.id, "Novo nome"],
        [expect.any(String), "Episódio 2"],
      ]);

      const ids = await tx
        .select()
        .from(externalIds)
        .where(eq(externalIds.provider, PROVIDER));
      expect(ids.filter((r) => r.entityType === "tv")).toHaveLength(1);
    }));

  it("reaproveita o gênero entre títulos", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      await store.writeTitle(providerTitle(), EXPIRES);
      await store.writeTitle(
        providerTitle({
          ref: { mediaType: "movie", externalId: "1399" },
          seasons: [],
        }),
        EXPIRES,
      );
      const genreIds = await tx
        .select()
        .from(externalIds)
        .where(eq(externalIds.provider, PROVIDER));
      expect(genreIds.filter((r) => r.entityType === "genre")).toHaveLength(1);
      // Filme e série com o mesmo número no TMDB são títulos diferentes.
      expect(genreIds.filter((r) => r.entityType !== "genre")).toHaveLength(2);
    }));

  it("adia a próxima atualização de um título gravado", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      const id = await store.writeTitle(providerTitle(), EXPIRES);
      const later = new Date("2032-01-01T00:00:00Z");
      await store.postponeTitle({ mediaType: "tv", externalId: "1399" }, later);
      expect((await store.readTitle(id, "pt-BR"))?.expiresAt).toEqual(later);
      // Sem efeito para título que não está no banco.
      await store.postponeTitle({ mediaType: "movie", externalId: "1" }, later);
    }));

  // O setup grava 9 títulos pelo pooler remoto (centenas de idas e vindas), o
  // que passa de 5 s com frequência; a consulta em si leva poucos ms.
  it(
    "lista só os títulos de biblioteca que ainda podem mudar e estão vencidos",
    () =>
      inRollback(async (tx) => {
        const store = createCatalogStore(tx, PROVIDER);
        const user = await createUser(tx);
        const past = new Date("2020-01-01T00:00:00Z");
        const now = new Date("2026-12-18T00:00:00Z");
        const ref = (mediaType: "tv" | "movie", externalId: string) => ({
          mediaType,
          externalId,
        });
        const add = async (
          mediaType: "tv" | "movie",
          externalId: string,
          status: ProviderTitle["status"],
          expiresAt: Date,
          library: { status: string; hidden?: boolean } | null,
        ) => {
          const id = await store.writeTitle(
            providerTitle({ ref: ref(mediaType, externalId), status }),
            expiresAt,
          );
          if (library) {
            await tx.insert(userTitles).values({
              userId: user,
              titleId: id,
              status: library.status,
              hidden: library.hidden ?? false,
            });
          }
        };
        // Entram: série em exibição vencida e filme planejado sem cache vencido
        // há mais tempo.
        await add("tv", "1", "returning", new Date("2026-12-10T00:00:00Z"), {
          status: "watching",
        });
        await add("movie", "2", "planned", past, { status: "watchlist" });
        // Ficam de fora: cache válido, série encerrada, filme lançado, oculto,
        // status da biblioteca que não gera lançamento e título fora de biblioteca.
        await add("tv", "3", "returning", EXPIRES, { status: "watching" });
        await add("tv", "4", "ended", past, { status: "watching" });
        await add("movie", "5", "released", past, { status: "watchlist" });
        await add("tv", "6", "returning", past, {
          status: "watching",
          hidden: true,
        });
        await add("tv", "7", "returning", past, { status: "dropped" });
        await add("movie", "8", "planned", past, { status: "watched" });
        await add("tv", "9", "returning", past, null);

        expect(await store.listTitlesDueForRefresh(now, 10)).toEqual([
          ref("movie", "2"),
          ref("tv", "1"),
        ]);
        expect(await store.listTitlesDueForRefresh(now, 1)).toEqual([
          ref("movie", "2"),
        ]);
        expect(await store.listTitlesDueForRefresh(now, 0)).toEqual([]);
      }),
    30_000,
  );

  it("o payload guarda o título sem os episódios", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      await store.writeTitle(providerTitle(), EXPIRES);
      const [row] = await tx
        .select()
        .from(providerPayloads)
        .where(eq(providerPayloads.provider, PROVIDER));
      expect(row.resource).toBe("tv/1399");
      expect(JSON.stringify(row.payload)).not.toContain("O Inverno");
    }));

  it("grava, lê e substitui buscas", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      const key = "search:pt-BR:1:got";
      expect(await store.readSearch(key)).toBeNull();
      await store.writeSearch(key, searchPage("Antigo"), EXPIRES);
      await store.writeSearch(key, searchPage(), EXPIRES);
      expect(await store.readSearch(key)).toEqual({
        value: searchPage(),
        expiresAt: EXPIRES,
      });
    }));

  it("apaga só as páginas do Descobrir vencidas antes do limite", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      const old = new Date("2026-01-01T00:00:00Z");
      const cutoff = new Date("2026-06-01T00:00:00Z");
      await store.writeSearch("discover:old", searchPage(), old);
      await store.writeSearch("discover:fresh", searchPage(), EXPIRES);
      await store.writeSearch("search:old", searchPage(), old);
      expect(await store.pruneDiscover(cutoff)).toBe(1);
      expect(await store.readSearch("discover:old")).toBeNull();
      expect(await store.readSearch("discover:fresh")).not.toBeNull();
      expect(await store.readSearch("search:old")).not.toBeNull();
    }));

  it("grava, lê e substitui prateleiras", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      const key = "shelf:pt-BR:BR:trending";
      expect(await store.readShelf(key)).toBeNull();
      await store.writeShelf(key, shelfItems(1), EXPIRES);
      await store.writeShelf(key, shelfItems(2), EXPIRES);
      expect(await store.readShelf(key)).toEqual({
        value: shelfItems(2),
        expiresAt: EXPIRES,
      });
    }));

  it("grava, lê e substitui onde assistir", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      const key = "providers:BR:tv/1399";
      expect(await store.readWatchProviders(key)).toBeNull();
      await store.writeWatchProviders(
        key,
        watchProviders({ flatrate: [] }),
        EXPIRES,
      );
      await store.writeWatchProviders(key, watchProviders(), EXPIRES);
      expect(await store.readWatchProviders(key)).toEqual({
        value: watchProviders(),
        expiresAt: EXPIRES,
      });
    }));

  it("grava e lê o elenco", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      const key = "cast:tv/1399/s1e1";
      expect(await store.readCast(key)).toBeNull();
      await store.writeCast(key, castMembers(), EXPIRES);
      expect(await store.readCast(key)).toEqual({
        value: castMembers(),
        expiresAt: EXPIRES,
      });
    }));
});

describe("RLS do catálogo", () => {
  it("authenticated lê títulos e episódios, mas não escreve nem vê o cache", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      const id = await store.writeTitle(providerTitle(), EXPIRES);
      const user = await createUser(tx);

      await asUser(tx, user, async (utx) => {
        const seen = await utx.select().from(titles).where(eq(titles.id, id));
        expect(seen).toHaveLength(1);
        const eps = await utx.select({ id: episodes.id }).from(episodes);
        expect(eps.length).toBeGreaterThan(0);
      });

      // Sem acesso para authenticated no cache do provedor, nos ids externos e
      // na escrita do catálogo (#427): 42501 ou 0 linhas, conforme o banco.
      await expectNoAccess(() =>
        asUser(tx, user, (utx) => utx.select().from(providerPayloads)),
      );
      await expectNoAccess(() =>
        asUser(tx, user, (utx) => utx.select().from(externalIds)),
      );
      await expectNoAccess(() =>
        asUser(tx, user, (utx) =>
          utx
            .update(titles)
            .set({ originalTitle: "Invasor" })
            .where(eq(titles.id, id))
            .returning({ id: titles.id }),
        ),
      );

      await expect(
        asUser(tx, user, (utx) =>
          utx.insert(titles).values({ mediaType: "movie", originalTitle: "X" }),
        ),
      ).rejects.toEqual(
        expect.objectContaining({
          cause: expect.objectContaining({ code: "42501" }),
        }),
      );
    }));

  // Sem grant nenhum desde a 0018: o visitante lê o catálogo pelo servidor.
  it("anon não lê o catálogo direto do banco", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      await store.writeTitle(providerTitle(), EXPIRES);
      await expect(
        tx.transaction(async (sp) => {
          await sp.execute(sql`set local role anon`);
          await sp.select().from(titles);
        }),
      ).rejects.toEqual(
        expect.objectContaining({
          cause: expect.objectContaining({ code: "42501" }),
        }),
      );
    }));
});

describe("nota do TMDB no título", () => {
  it("regravar atualiza a nota, e título sem voto fica sem nota", () =>
    inRollback(async (tx) => {
      const store = createCatalogStore(tx, PROVIDER);
      const id = await store.writeTitle(
        providerTitle({ voteAverage: 7.8, voteCount: 1234 }),
        EXPIRES,
      );
      await store.writeTitle(
        providerTitle({ voteAverage: 8, voteCount: 1300 }),
        EXPIRES,
      );
      expect(
        (await store.readTitle(id, "pt-BR"))?.value.title.tmdbRating,
      ).toEqual({ average: 8, count: 1300 });
      await store.writeTitle(
        providerTitle({ voteAverage: null, voteCount: null }),
        EXPIRES,
      );
      expect(
        (await store.readTitle(id, "pt-BR"))?.value.title.tmdbRating,
      ).toBeNull();
    }));

  it("aceita a faixa de 0 a 10 e recusa o resto", async () => {
    await inRollback(async (tx) => {
      const insert = (average: string | null, count: number | null) =>
        tx.transaction((sp) =>
          sp.insert(titles).values({
            mediaType: "movie",
            originalTitle: "Nota",
            tmdbVoteAverage: average,
            tmdbVoteCount: count,
          }),
        );
      await insert("7.8", 1234);
      await insert(null, null);
      for (const [average, count] of [
        ["10.1", 1],
        ["-0.1", 1],
        ["5.0", -1],
      ] as const) {
        await expect(insert(average, count)).rejects.toEqual(
          expect.objectContaining({
            cause: expect.objectContaining({ code: "23514" }),
          }),
        );
      }
    });
  });
});
