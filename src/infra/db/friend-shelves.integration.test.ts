import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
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
  ratings,
  titles,
  watchEvents,
} from "./schema";

// Exercita a migration 0056 (#729): `app.friend_shelf` e `app.title_friends`.
afterAll(closeTestDb);

type Tx = Parameters<Parameters<typeof inRollback>[0]>[0];
type Row = Record<string, unknown>;
const HORA = 3600_000;
const atras = (h: number) => new Date(Date.now() - h * HORA);

async function ligar(tx: Tx) {
  await tx.execute(
    sql`update early_access_features set state = 'all' where key = 'atividade-amigos'`,
  );
}

// Quem olha precisa compartilhar o tipo para ver o dos amigos (#777).
async function quemOlha(tx: Tx) {
  const eu = await createUser(tx);
  await tx
    .insert(accountPrivacy)
    .values({ userId: eu, birthDate: "1990-01-01" });
  return eu;
}

async function amigoDe(tx: Tx, eu: string, privacidade = {}) {
  const amigo = await createUser(tx);
  await tx
    .insert(accountPrivacy)
    .values({ userId: amigo, birthDate: "1990-01-01", ...privacidade });
  await asUser(tx, eu, (u) =>
    u.insert(follows).values({ followerId: eu, followeeId: amigo }),
  );
  return amigo;
}

async function filme(tx: Tx, nome: string) {
  const [t] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: nome })
    .returning({ id: titles.id });
  return t.id;
}

async function viu(tx: Tx, userId: string, titleId: string, horas = 1) {
  await tx.insert(watchEvents).values({
    userId,
    titleId,
    watchedAt: atras(horas),
    watchedAtPrecision: "exact",
    source: "live",
  });
}

const prateleira = (tx: Tx, eu: string, kind: string) =>
  asUser(tx, eu, async (u) => {
    const r = await u.execute(
      sql`select * from app.friend_shelf(${kind}::text)`,
    );
    return [...r] as Row[];
  });

const doTitulo = (tx: Tx, eu: string, titleId: string) =>
  asUser(tx, eu, async (u) => {
    const r = await u.execute(
      sql`select * from app.title_friends(${titleId}::uuid)`,
    );
    return [...r] as Row[];
  });

describe("prateleiras de amigos", () => {
  it("só com a chave ligada e só ao vivo nos últimos 30 dias", () =>
    inRollback(async (tx) => {
      const eu = await quemOlha(tx);
      const a = await amigoDe(tx, eu);
      const f = await filme(tx, "Ao vivo");
      const velho = await filme(tx, "Velho");
      await viu(tx, a, f);
      await viu(tx, a, velho, 24 * 40);
      await tx.insert(watchEvents).values({
        userId: a,
        titleId: await filme(tx, "Importado"),
        watchedAt: atras(1),
        watchedAtPrecision: "exact",
        source: "import_trakt",
      });
      expect(await prateleira(tx, eu, "watched")).toHaveLength(0);
      await ligar(tx);
      const rows = await prateleira(tx, eu, "watched");
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ title_name: "Ao vivo", friend_count: 1 });
      expect(rows[0].friends).toEqual([
        expect.objectContaining({ id: a, handle: expect.any(String) }),
      ]);
      expect(await prateleira(tx, eu, "invalido")).toHaveLength(0);
    }));

  it("em alta ordena por quantos amigos; interruptor e bloqueio valem", () =>
    inRollback(async (tx) => {
      await ligar(tx);
      const eu = await quemOlha(tx);
      const a = await amigoDe(tx, eu);
      const b = await amigoDe(tx, eu);
      const mudo = await amigoDe(tx, eu, { shareWatched: false });
      const bloqueado = await amigoDe(tx, eu);
      await tx.insert(blocks).values({ blockerId: bloqueado, blockedId: eu });
      const pop = await filme(tx, "Popular");
      const raro = await filme(tx, "Raro");
      await viu(tx, a, pop, 1);
      await viu(tx, b, pop, 2);
      await viu(tx, mudo, pop, 3);
      await viu(tx, bloqueado, pop, 4);
      await viu(tx, a, raro, 0.5);
      const rows = await prateleira(tx, eu, "trending");
      expect(rows.map((r) => r.title_name)).toEqual(["Popular", "Raro"]);
      expect(rows[0].friend_count).toBe(2);
      // Fotos: no máximo 3, só de quem aparece (nem o que desligou, nem o
      // bloqueado), do que assistiu mais recentemente para o mais antigo.
      expect(
        (rows[0].friends as Array<{ id: string }>).map((f) => f.id),
      ).toEqual([a, b]);
    }));

  it("bem avaliados: média >= 4 estrelas, só quem compartilha notas", () =>
    inRollback(async (tx) => {
      await ligar(tx);
      const eu = await quemOlha(tx);
      const a = await amigoDe(tx, eu);
      const b = await amigoDe(tx, eu, { shareRatings: false });
      const bom = await filme(tx, "Bom");
      const ruim = await filme(tx, "Ruim");
      const escondido = await filme(tx, "Escondido");
      await viu(tx, a, bom);
      await viu(tx, a, ruim);
      await viu(tx, b, escondido);
      await tx.insert(ratings).values([
        { userId: a, titleId: bom, halfStars: 10 },
        { userId: a, titleId: ruim, halfStars: 4 },
        { userId: b, titleId: escondido, halfStars: 10 },
      ]);
      const rows = await prateleira(tx, eu, "rated");
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ title_name: "Bom" });
      expect(Number(rows[0].avg_half_stars)).toBe(10);
    }));
});

describe("amigos que assistiram o título", () => {
  it("lista com total, nota conforme o interruptor, sem bloqueados", () =>
    inRollback(async (tx) => {
      await ligar(tx);
      const eu = await quemOlha(tx);
      const a = await amigoDe(tx, eu);
      const b = await amigoDe(tx, eu, { shareRatings: false });
      const bloqueado = await amigoDe(tx, eu);
      await tx.insert(blocks).values({ blockerId: eu, blockedId: bloqueado });
      const estranho = await createUser(tx);
      const f = await filme(tx, "Filme");
      for (const u of [a, b, bloqueado, estranho]) await viu(tx, u, f, 24 * 90);
      await tx.insert(ratings).values([
        { userId: a, titleId: f, halfStars: 9 },
        { userId: b, titleId: f, halfStars: 9 },
      ]);
      const rows = await doTitulo(tx, eu, f);
      expect(rows).toHaveLength(2);
      expect(rows[0].total).toBe(2);
      const porId = Object.fromEntries(rows.map((r) => [r.actor_id, r]));
      expect(porId[a].half_stars).toBe(9);
      expect(porId[b].half_stars).toBeNull();
    }));

  it("sem a chave ligada não devolve nada", () =>
    inRollback(async (tx) => {
      const eu = await quemOlha(tx);
      const a = await amigoDe(tx, eu);
      const f = await filme(tx, "Filme");
      await viu(tx, a, f);
      await tx.execute(
        sql`update early_access_features set state = 'off' where key = 'atividade-amigos'`,
      );
      expect(await doTitulo(tx, eu, f)).toHaveLength(0);
    }));
});
