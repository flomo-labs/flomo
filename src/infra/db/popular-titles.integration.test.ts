import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { createLibraryRepository } from "./library-repository";
import { listPopularTitles } from "./popular-titles-repository";
import {
  accountPrivacy,
  ratings,
  titles,
  titleTranslations,
  userRoles,
  userTitles,
  watchEvents,
} from "./schema";

// Exercita a migration 0119 (#1199): `app.popular_titles`.
afterAll(closeTestDb);

type Tx = Parameters<Parameters<typeof inRollback>[0]>[0];
const DIA = 24 * 3600_000;

async function pessoa(tx: Tx, privacidade = {}) {
  const id = await createUser(tx);
  await tx
    .insert(accountPrivacy)
    .values({ userId: id, birthDate: "1990-01-01", ...privacidade });
  return id;
}

async function filme(
  tx: Tx,
  nome: string,
  posterPath: string | null = "/p.jpg",
) {
  const [t] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: nome })
    .returning({ id: titles.id });
  await tx
    .insert(titleTranslations)
    .values({ titleId: t.id, locale: "pt-BR", title: nome, posterPath });
  return t.id;
}

async function banir(tx: Tx, alvo: string) {
  const admin = await createUser(tx);
  await tx.insert(userRoles).values({ userId: admin, role: "admin" });
  await asUser(tx, admin, (u) =>
    u.execute(
      sql`select app.moderation_sanction_apply(${alvo}::uuid, 'ban', null::integer, 'Motivo da sanção', null::uuid)`,
    ),
  );
}

async function viu(
  tx: Tx,
  userId: string,
  titleId: string,
  { dias = 1, source = "live" } = {},
) {
  await tx.insert(watchEvents).values({
    userId,
    titleId,
    watchedAt: new Date(Date.now() - dias * DIA),
    watchedAtPrecision: "exact",
    source: source as "live",
  });
}

// Como o servidor chama. No Supabase, `postgres` não é superusuário: só vira
// flomo_app com o grant abaixo, desfeito junto da transação.
async function populares(tx: Tx) {
  await tx.execute(
    sql`grant flomo_app to current_user with inherit false, set true`,
  );
  await tx.execute(sql`set local role flomo_app`);
  const rows = await tx.execute<{ title_id: string }>(
    sql`select * from app.popular_titles(30)`,
  );
  await tx.execute(sql`reset role`);
  return rows;
}

// O banco pode ter registros de outros: só importam os títulos do teste.
async function ids(tx: Tx, meus: string[]) {
  return [...(await populares(tx))]
    .map((r) => r.title_id)
    .filter((id) => meus.includes(id));
}

async function tres(tx: Tx) {
  return [await pessoa(tx), await pessoa(tx), await pessoa(tx)];
}

describe("app.popular_titles", () => {
  it("exige três pessoas diferentes, por mais que uma só repita", async () => {
    await inRollback(async (tx) => {
      const [a, b, c] = await tres(tx);
      const comTres = await filme(tx, "Três");
      const comDois = await filme(tx, "Dois");
      for (const u of [a, b, c]) await viu(tx, u, comTres);
      for (const u of [a, a, a, b]) await viu(tx, u, comDois);
      expect(await ids(tx, [comTres, comDois])).toEqual([comTres]);
    });
  });

  it("ignora importação, registro antigo e título sem pôster", async () => {
    await inRollback(async (tx) => {
      const gente = await tres(tx);
      const importado = await filme(tx, "Importado");
      const antigo = await filme(tx, "Antigo");
      const semPoster = await filme(tx, "Sem pôster", null);
      for (const u of gente) {
        await viu(tx, u, importado, { source: "import_tvtime" });
        await viu(tx, u, antigo, { dias: 31 });
        await viu(tx, u, semPoster);
      }
      expect(await ids(tx, [importado, antigo, semPoster])).toEqual([]);
    });
  });

  it("não conta quem não compartilha, é menor ou está banido", async () => {
    await inRollback(async (tx) => {
      const [a, b] = await tres(tx);
      const fechado = await pessoa(tx, { shareWatched: false });
      const menor = await pessoa(tx, { birthDate: "2015-01-01" });
      const banido = await pessoa(tx);
      await banir(tx, banido);
      const t = await filme(tx, "Só dois contam");
      // Um terceiro válido completaria o mínimo: os outros três não contam.
      for (const u of [a, b, fechado, menor, banido]) await viu(tx, u, t);
      expect(await ids(tx, [t])).toEqual([]);
    });
  });

  it("a chave explorar nasce desligada e o servidor pode consultá-la", async () => {
    await inRollback(async (tx) => {
      await tx.execute(
        sql`grant flomo_app to current_user with inherit false, set true`,
      );
      await tx.execute(sql`set local role flomo_app`);
      const [r] = await tx.execute<{ enabled: boolean }>(
        sql`select app.feature_enabled('explorar') as enabled`,
      );
      expect(r.enabled).toBe(false);
    });
  });

  it("não é entregue a visitante nem a quem entrou", async () => {
    await inRollback(async (tx) => {
      const [r] = await tx.execute<{ anon: boolean; auth: boolean }>(
        sql`select
          has_function_privilege('anon', 'app.popular_titles(integer)', 'execute') as anon,
          has_function_privilege('authenticated', 'app.popular_titles(integer)', 'execute') as auth`,
      );
      expect(r).toEqual({ anon: false, auth: false });
    });
  });
});

describe("listPopularTitles", () => {
  it("traduz as linhas da função", async () => {
    await inRollback(async (tx) => {
      const gente = await tres(tx);
      const t = await filme(tx, "Popular");
      for (const u of gente) await viu(tx, u, t);
      const rows = await listPopularTitles(tx, 30);
      expect(rows.find((r) => r.titleId === t)).toEqual({
        titleId: t,
        name: "Popular",
        posterPath: "/p.jpg",
        mediaType: "movie",
      });
    });
  });
});

// Ponto de partida e corte de "Porque você assistiu" (#1200).
describe("consultas das recomendações", () => {
  it("parte do mais recente, sem abandonado nem mal avaliado", async () => {
    await inRollback(async (tx) => {
      const eu = await pessoa(tx);
      const [bom, ruim, largado, naFila] = [
        await filme(tx, "Bom"),
        await filme(tx, "Ruim"),
        await filme(tx, "Largado"),
        await filme(tx, "Na fila"),
      ];
      await viu(tx, eu, bom, { dias: 5 });
      await viu(tx, eu, ruim, { dias: 1 });
      await viu(tx, eu, largado, { dias: 2 });
      await asUser(tx, eu, async (u) => {
        await u
          .insert(ratings)
          .values({ userId: eu, titleId: ruim, halfStars: 4 });
        await u.insert(userTitles).values([
          { userId: eu, titleId: largado, status: "dropped" },
          { userId: eu, titleId: naFila, status: "watchlist" },
        ]);
        await u.insert(userTitles).values(
          [bom, ruim].map((titleId) => ({
            userId: eu,
            titleId,
            status: "watched",
          })),
        );
        const repo = createLibraryRepository(u);
        expect(await repo.findRecommendationSeeds(eu, 3)).toEqual([bom]);
        expect(await repo.findRecommendationSeeds(eu, 3, "tv")).toEqual([]);
        const todos = [bom, naFila];
        expect(await repo.findSeenTitleIds(eu, todos)).toEqual([bom]);
        expect(
          await repo.findSeenTitleIds(eu, todos, { includeLibrary: true }),
        ).toEqual(expect.arrayContaining(todos));
      });
    });
  });
});

describe("app.also_watched", () => {
  it("devolve o que pelo menos três pessoas viram junto, inclusive importado", async () => {
    await inRollback(async (tx) => {
      const [a, b, c] = await tres(tx);
      const fechado = await pessoa(tx, { shareWatched: false });
      const x = await filme(tx, "X");
      const junto = await filme(tx, "Junto");
      const pouco = await filme(tx, "Pouco");
      for (const u of [a, b, c]) {
        await viu(tx, u, x);
        await viu(tx, u, junto, { dias: 400, source: "import_tvtime" });
      }
      await viu(tx, fechado, x);
      for (const u of [a, b, fechado]) await viu(tx, u, pouco);
      await tx.execute(
        sql`grant flomo_app to current_user with inherit false, set true`,
      );
      await tx.execute(sql`set local role flomo_app`);
      const rows = await tx.execute<{ title_id: string }>(
        sql`select * from app.also_watched(${x}::uuid, 30)`,
      );
      expect([...rows].map((r) => r.title_id)).toEqual([junto]);
    });
  });
});
