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
  characterVotes,
  commentLikes,
  comments,
  episodes,
  follows,
  profiles,
  ratings,
  seasons,
  titles,
  watchEvents,
} from "./schema";

// Exercita a migration 0055 (#720): `app.friend_activity`, a atividade de quem
// a pessoa segue, com visibilidade, interruptores e agrupamento.
afterAll(closeTestDb);

type Tx = Parameters<Parameters<typeof inRollback>[0]>[0];

const HORA = 3600_000;

function atras(horas: number) {
  return new Date(Date.now() - horas * HORA);
}

async function ligarFuncionalidade(tx: Tx) {
  await tx.execute(
    sql`update early_access_features set state = 'all' where key = 'atividade-amigos'`,
  );
}

// Segue como a própria pessoa (o estado nasce por gatilho).
async function seguir(tx: Tx, follower: string, followee: string) {
  await asUser(tx, follower, (u) =>
    u.insert(follows).values({ followerId: follower, followeeId: followee }),
  );
}

async function adulto(tx: Tx, userId: string) {
  await tx.insert(accountPrivacy).values({ userId, birthDate: "1990-01-01" });
}

async function feed(tx: Tx, userId: string, limit = 30) {
  return asUser(tx, userId, async (u) => {
    const rows = await u.execute(
      sql`select * from app.friend_activity(${limit}::int)`,
    );
    return rows as unknown as Array<Record<string, unknown>>;
  });
}

async function serie(tx: Tx, nome = "Série") {
  const [t] = await tx
    .insert(titles)
    .values({ mediaType: "tv", originalTitle: nome })
    .returning({ id: titles.id });
  const [s] = await tx
    .insert(seasons)
    .values({ titleId: t.id, seasonNumber: 1 })
    .returning({ id: seasons.id });
  const eps = await tx
    .insert(episodes)
    .values([1, 2, 3].map((n) => ({ seasonId: s.id, episodeNumber: n })))
    .returning({ id: episodes.id, n: episodes.episodeNumber });
  return { titleId: t.id, eps: eps.sort((a, b) => a.n - b.n) };
}

async function filme(tx: Tx, nome = "Filme") {
  const [t] = await tx
    .insert(titles)
    .values({ mediaType: "movie", originalTitle: nome })
    .returning({ id: titles.id });
  return t.id;
}

describe("atividade dos amigos", () => {
  it("só mostra com a funcionalidade ligada, e nada para quem não segue ninguém", () =>
    inRollback(async (tx) => {
      const eu = await createUser(tx);
      await adulto(tx, eu);
      const amigo = await createUser(tx);
      await adulto(tx, amigo);
      const f = await filme(tx);
      await tx.insert(watchEvents).values({
        userId: amigo,
        titleId: f,
        watchedAt: atras(1),
        watchedAtPrecision: "exact",
        source: "live",
      });
      await seguir(tx, eu, amigo);
      expect(await feed(tx, eu)).toHaveLength(0); // chave desligada
      await ligarFuncionalidade(tx);
      expect(await feed(tx, eu)).toHaveLength(1);
      expect(await feed(tx, amigo)).toHaveLength(0); // não segue ninguém
    }));

  it("só registros ao vivo, dentro de 30 dias, e some ao desmarcar", () =>
    inRollback(async (tx) => {
      await ligarFuncionalidade(tx);
      const eu = await createUser(tx);
      await adulto(tx, eu);
      const amigo = await createUser(tx);
      await adulto(tx, amigo);
      await seguir(tx, eu, amigo);
      const base = {
        userId: amigo,
        watchedAt: atras(2),
        watchedAtPrecision: "exact",
      };
      const a = await filme(tx, "Ao vivo");
      const b = await filme(tx, "Retroativo");
      const c = await filme(tx, "Importado");
      const d = await filme(tx, "Antigo");
      const [vivo] = await tx
        .insert(watchEvents)
        .values({ ...base, titleId: a, source: "live" })
        .returning({ id: watchEvents.id });
      await tx
        .insert(watchEvents)
        .values({ ...base, titleId: b, source: "backfill" });
      await tx.insert(watchEvents).values({
        ...base,
        titleId: c,
        source: "import_trakt",
      });
      await tx.insert(watchEvents).values({
        ...base,
        titleId: d,
        source: "live",
        watchedAt: atras(24 * 40),
      });
      const rows = await feed(tx, eu);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        kind: "watched",
        actor_id: amigo,
        title_name: "Ao vivo",
        item_count: 1,
      });
      await tx.execute(sql`delete from watch_events where id = ${vivo.id}`);
      expect(await feed(tx, eu)).toHaveLength(0);
    }));

  it("agrupa maratona da mesma série na janela de 6 h e leva a nota de um item só", () =>
    inRollback(async (tx) => {
      await ligarFuncionalidade(tx);
      const eu = await createUser(tx);
      await adulto(tx, eu);
      const amigo = await createUser(tx);
      await adulto(tx, amigo);
      await seguir(tx, eu, amigo);
      const s = await serie(tx);
      const t0 = Math.floor(Date.now() / (6 * HORA)) * 6 * HORA - 6 * HORA;
      for (const [i, ep] of s.eps.entries()) {
        await tx.insert(watchEvents).values({
          userId: amigo,
          titleId: s.titleId,
          episodeId: ep.id,
          watchedAt: new Date(t0 + (i + 1) * 600_000),
          watchedAtPrecision: "exact",
          source: "live",
        });
      }
      let rows = await feed(tx, eu);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        item_count: 3,
        season_from: 1,
        episode_from: 1,
        season_to: 1,
        episode_to: 3,
        half_stars: null,
      });
      // Um item só, com nota: a nota aparece.
      const f = await filme(tx);
      await tx.insert(watchEvents).values({
        userId: amigo,
        titleId: f,
        watchedAt: atras(1),
        watchedAtPrecision: "exact",
        source: "live",
      });
      await tx
        .insert(ratings)
        .values({ userId: amigo, titleId: f, halfStars: 9 });
      rows = await feed(tx, eu);
      expect(rows[0]).toMatchObject({ title_name: "Filme", half_stars: 9 });
      // Sem compartilhar notas: o item aparece sem a nota.
      await tx
        .update(accountPrivacy)
        .set({ shareRatings: false })
        .where(sql`user_id = ${amigo}`);
      rows = await feed(tx, eu);
      expect(rows[0]).toMatchObject({ title_name: "Filme", half_stars: null });
    }));

  it("interruptores: padrão pela idade e o que foi gravado vale", () =>
    inRollback(async (tx) => {
      await ligarFuncionalidade(tx);
      const eu = await createUser(tx);
      await adulto(tx, eu);
      const menor = await createUser(tx);
      const semData = await createUser(tx);
      const desligou = await createUser(tx);
      await tx
        .insert(accountPrivacy)
        .values({ userId: menor, birthDate: "2015-01-01" });
      await tx.insert(accountPrivacy).values({
        userId: desligou,
        birthDate: "1990-01-01",
        shareWatched: false,
      });
      const f = await filme(tx);
      for (const u of [menor, semData, desligou]) {
        await seguir(tx, eu, u);
        await tx.insert(watchEvents).values({
          userId: u,
          titleId: f,
          watchedAt: atras(1),
          watchedAtPrecision: "exact",
          source: "live",
        });
      }
      expect(await feed(tx, eu)).toHaveLength(0);
      await tx
        .update(accountPrivacy)
        .set({ shareWatched: true })
        .where(sql`user_id = ${menor}`);
      const rows = await feed(tx, eu);
      expect(rows).toHaveLength(1);
      expect(rows[0].actor_id).toBe(menor);
    }));

  it("perfil privado: só com vínculo aceito; pedido pendente e bloqueio escondem", () =>
    inRollback(async (tx) => {
      await ligarFuncionalidade(tx);
      const eu = await createUser(tx);
      await adulto(tx, eu);
      const privado = await createUser(tx);
      const bloqueado = await createUser(tx);
      await adulto(tx, privado);
      await adulto(tx, bloqueado);
      await tx
        .update(profiles)
        .set({ isPrivate: true })
        .where(sql`id = ${privado}`);
      const f = await filme(tx);
      for (const u of [privado, bloqueado]) {
        await tx.insert(watchEvents).values({
          userId: u,
          titleId: f,
          watchedAt: atras(1),
          watchedAtPrecision: "exact",
          source: "live",
        });
      }
      await seguir(tx, eu, privado); // vira solicitação
      await seguir(tx, eu, bloqueado);
      expect((await feed(tx, eu)).map((r) => r.actor_id)).toEqual([bloqueado]);
      await tx.execute(
        sql`update follows set status = 'accepted' where follower_id = ${eu} and followee_id = ${privado}`,
      );
      expect(await feed(tx, eu)).toHaveLength(2);
      // O amigo bloqueou quem segue: some, sem aviso.
      await tx.execute(
        sql`insert into blocks (blocker_id, blocked_id) values (${bloqueado}, ${eu})`,
      );
      expect((await feed(tx, eu)).map((r) => r.actor_id)).toEqual([privado]);
    }));

  it("comentários e curtidas: só os legíveis, curtidas agrupadas, e cursor sem repetir", () =>
    inRollback(async (tx) => {
      await ligarFuncionalidade(tx);
      const eu = await createUser(tx);
      await adulto(tx, eu);
      const amigo = await createUser(tx);
      const autorPrivado = await createUser(tx);
      const autorPublico = await createUser(tx);
      await adulto(tx, amigo);
      await tx
        .update(profiles)
        .set({ isPrivate: true })
        .where(sql`id = ${autorPrivado}`);
      await seguir(tx, eu, amigo);
      const f = await filme(tx, "Com comentários");
      const [visivel] = await tx
        .insert(comments)
        .values({ userId: autorPublico, titleId: f, body: "Visível" })
        .returning({ id: comments.id });
      const [oculto] = await tx
        .insert(comments)
        .values({ userId: autorPrivado, titleId: f, body: "Oculto" })
        .returning({ id: comments.id });
      await tx.insert(comments).values({
        userId: amigo,
        titleId: f,
        body: "Do amigo",
        createdAt: atras(3),
      });
      await tx
        .insert(commentLikes)
        .values({ commentId: visivel.id, userId: amigo, createdAt: atras(2) });
      await tx
        .insert(commentLikes)
        .values({ commentId: oculto.id, userId: amigo, createdAt: atras(1) });
      const rows = await feed(tx, eu);
      // Curtida no comentário oculto não aparece; a visível e o comentário do amigo sim.
      expect(rows.map((r) => r.kind)).toEqual(["like", "comment"]);
      expect(rows[0]).toMatchObject({
        comment_body: "Visível",
        item_count: 1,
        comment_author_id: autorPublico,
      });
      expect(rows[1]).toMatchObject({ comment_body: "Do amigo" });
      // Cursor: a página seguinte continua depois do último evento recebido.
      const primeira = await asUser(tx, eu, async (u) => {
        const r = await u.execute(
          sql`select * from app.friend_activity(1::int)`,
        );
        return r as unknown as Array<Record<string, unknown>>;
      });
      expect(primeira).toHaveLength(1);
      const segunda = await asUser(tx, eu, async (u) => {
        const r = await u.execute(
          sql`select * from app.friend_activity(1::int, ${String(primeira[0].occurred_at)}::timestamptz, ${primeira[0].event_key as string})`,
        );
        return r as unknown as Array<Record<string, unknown>>;
      });
      expect(segunda).toHaveLength(1);
      expect(segunda[0].event_key).not.toBe(primeira[0].event_key);
    }));

  it("o comentário volta com o alvo: título, temporada ou episódio", () =>
    inRollback(async (tx) => {
      await ligarFuncionalidade(tx);
      const eu = await createUser(tx);
      await adulto(tx, eu);
      const amigo = await createUser(tx);
      const curtidor = await createUser(tx);
      await adulto(tx, amigo);
      await adulto(tx, curtidor);
      await seguir(tx, eu, amigo);
      await seguir(tx, eu, curtidor);
      const s = await serie(tx);
      const [{ seasonId }] = await tx
        .select({ seasonId: episodes.seasonId })
        .from(episodes)
        .where(sql`id = ${s.eps[1].id}`);
      const base = { userId: amigo, titleId: s.titleId };
      await tx
        .insert(comments)
        .values({ ...base, body: "No título", createdAt: atras(3) });
      await tx.insert(comments).values({
        ...base,
        seasonId,
        body: "Na temporada",
        createdAt: atras(2),
      });
      const [noEpisodio] = await tx
        .insert(comments)
        .values({
          ...base,
          episodeId: s.eps[1].id,
          body: "No episódio",
          createdAt: atras(1),
        })
        .returning({ id: comments.id });
      await tx.insert(commentLikes).values({
        commentId: noEpisodio.id,
        userId: curtidor,
        createdAt: atras(0.5),
      });
      const alvo = (await feed(tx, eu)).map((r) => [
        r.kind,
        r.comment_body,
        r.comment_season,
        r.comment_episode,
      ]);
      expect(alvo).toEqual([
        ["like", "No episódio", 1, 2],
        ["comment", "No episódio", 1, 2],
        ["comment", "Na temporada", 1, null],
        ["comment", "No título", null, null],
      ]);
      // O repositório passa o alvo adiante.
      const { createFriendActivityRepository } =
        await import("./friend-activity-repository");
      const events = await asUser(tx, eu, (u) =>
        createFriendActivityRepository(u).list({ limit: 10, after: null }),
      );
      expect(
        events.map((e) => [e.comment?.seasonNumber, e.comment?.episodeNumber]),
      ).toEqual([
        [1, 2],
        [1, 2],
        [1, null],
        [null, null],
      ]);
    }));

  it("visitante não chama a função", () =>
    inRollback(async (tx) => {
      await expect(
        tx.transaction(async (t) => {
          await t.execute(sql`set local role anon`);
          await t.execute(sql`select * from app.friend_activity()`);
        }),
      ).rejects.toEqual(
        expect.objectContaining({
          cause: expect.objectContaining({ code: "42501" }),
        }),
      );
    }));
});

describe("repositório da atividade dos amigos", () => {
  it("devolve eventos tipados e pagina pelo cursor sem repetir", () =>
    inRollback(async (tx) => {
      await ligarFuncionalidade(tx);
      const eu = await createUser(tx);
      await adulto(tx, eu);
      const amigo = await createUser(tx);
      await adulto(tx, amigo);
      await seguir(tx, eu, amigo);
      const filmes = [
        await filme(tx, "A"),
        await filme(tx, "B"),
        await filme(tx, "C"),
      ];
      for (const [i, id] of filmes.entries()) {
        await tx.insert(watchEvents).values({
          userId: amigo,
          titleId: id,
          watchedAt: atras(i * 7 + 1),
          watchedAtPrecision: "exact",
          source: "live",
        });
      }
      const { createFriendActivityRepository } =
        await import("./friend-activity-repository");
      const vistos: string[] = [];
      let after: { cursorAt: string; eventKey: string } | null = null;
      for (let i = 0; i < 4; i++) {
        const page = await asUser(tx, eu, (u) =>
          createFriendActivityRepository(u).list({ limit: 2, after }),
        );
        for (const e of page) vistos.push(e.title.name);
        if (page.length < 2) break;
        const last = page[page.length - 1];
        after = { cursorAt: last.cursorAt, eventKey: last.eventKey };
      }
      expect(vistos).toEqual(["A", "B", "C"]);
    }));

  it("voto em personagem: evento #Team, pelo interruptor de assistidos, só dos últimos 30 dias", () =>
    inRollback(async (tx) => {
      await ligarFuncionalidade(tx);
      const eu = await createUser(tx);
      await adulto(tx, eu);
      const amigo = await createUser(tx);
      await adulto(tx, amigo);
      await seguir(tx, eu, amigo);
      const s = await serie(tx);
      const [ep1, ep2, ep3] = s.eps;
      await tx.insert(characterVotes).values([
        {
          userId: amigo,
          titleId: s.titleId,
          episodeId: ep1.id,
          personId: "1",
          personName: "Jason Sudeikis",
          character: "Ted Lasso",
          createdAt: atras(2),
        },
        {
          userId: amigo,
          titleId: s.titleId,
          episodeId: ep2.id,
          personId: "2",
          personName: "Hannah Waddingham",
          character: null,
          createdAt: atras(24 * 40),
        },
        {
          // Quem se interpreta ("Self - Host") usa o nome do ator.
          userId: amigo,
          titleId: s.titleId,
          episodeId: ep3.id,
          personId: "3",
          personName: "Jimmy Fallon",
          character: "Self - Host",
          createdAt: atras(1),
        },
      ]);
      const rows = await feed(tx, eu);
      expect(rows).toHaveLength(2);
      expect(rows[0]).toMatchObject({
        kind: "vote",
        character_name: "Jimmy Fallon",
        episode_from: 3,
      });
      expect(rows[1]).toMatchObject({
        kind: "vote",
        actor_id: amigo,
        character_name: "Ted Lasso",
        season_from: 1,
        episode_from: 1,
        item_count: 1,
      });
      await tx
        .update(accountPrivacy)
        .set({ shareWatched: false })
        .where(sql`user_id = ${amigo}`);
      expect(await feed(tx, eu)).toHaveLength(0);
    }));

  it("voto junto do assistiu na mesma janela: uma linha só; sozinho, leva a nota", () =>
    inRollback(async (tx) => {
      await ligarFuncionalidade(tx);
      const eu = await createUser(tx);
      await adulto(tx, eu);
      const amigo = await createUser(tx);
      await adulto(tx, amigo);
      await seguir(tx, eu, amigo);
      const s = await serie(tx);
      const [ep1, ep2] = s.eps;
      const t0 = Math.floor(Date.now() / (6 * HORA)) * 6 * HORA - 6 * HORA;
      // Episódio 1: assistiu e votou na mesma janela de 6 h.
      await tx.insert(watchEvents).values({
        userId: amigo,
        titleId: s.titleId,
        episodeId: ep1.id,
        watchedAt: new Date(t0 + 600_000),
        watchedAtPrecision: "exact",
        source: "live",
      });
      await tx.insert(characterVotes).values({
        userId: amigo,
        titleId: s.titleId,
        episodeId: ep1.id,
        personId: "1",
        personName: "Jason Sudeikis",
        character: "Ted Lasso",
        createdAt: new Date(t0 + 900_000),
      });
      let rows = await feed(tx, eu);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        kind: "watched",
        character_name: "Ted Lasso",
      });
      // Voto de outro episódio, dias depois e sem "assistiu" na janela: sozinho,
      // com a nota do episódio.
      await tx.insert(characterVotes).values({
        userId: amigo,
        titleId: s.titleId,
        episodeId: ep2.id,
        personId: "2",
        personName: "Brett Goldstein",
        character: "Roy Kent",
        createdAt: atras(24 * 3),
      });
      await tx.insert(ratings).values({
        userId: amigo,
        titleId: s.titleId,
        episodeId: ep2.id,
        halfStars: 8,
      });
      rows = await feed(tx, eu);
      expect(rows).toHaveLength(2);
      expect(rows[1]).toMatchObject({
        kind: "vote",
        character_name: "Roy Kent",
        half_stars: 8,
      });
      await tx
        .update(accountPrivacy)
        .set({ shareRatings: false })
        .where(sql`user_id = ${amigo}`);
      rows = await feed(tx, eu);
      expect(rows[1]).toMatchObject({ kind: "vote", half_stars: null });
    }));
});

describe("reciprocidade da atividade (#777)", () => {
  // Um amigo adulto com um evento de cada tipo, a nota junto do "assistiu".
  async function montar(tx: Tx) {
    await ligarFuncionalidade(tx);
    const eu = await createUser(tx);
    const amigo = await createUser(tx);
    const autor = await createUser(tx);
    await adulto(tx, amigo);
    await seguir(tx, eu, amigo);
    const f = await filme(tx);
    await tx.insert(watchEvents).values({
      userId: amigo,
      titleId: f,
      watchedAt: atras(1),
      watchedAtPrecision: "exact",
      source: "live",
    });
    await tx
      .insert(ratings)
      .values({ userId: amigo, titleId: f, halfStars: 9 });
    await tx.insert(comments).values({
      userId: amigo,
      titleId: f,
      body: "Do amigo",
      createdAt: atras(2),
    });
    const [c] = await tx
      .insert(comments)
      .values({ userId: autor, titleId: f, body: "Curtido" })
      .returning({ id: comments.id });
    await tx
      .insert(commentLikes)
      .values({ commentId: c.id, userId: amigo, createdAt: atras(3) });
    return { eu, titleId: f };
  }

  const resumo = async (tx: Tx, eu: string) =>
    (await feed(tx, eu)).map((r) => [r.kind, r.half_stars]);

  const todos = [
    ["watched", 9],
    ["comment", null],
    ["like", null],
  ];

  it.each([
    ["shareWatched", todos.slice(1)],
    ["shareRatings", [["watched", null], ...todos.slice(1)]],
    ["shareComments", [todos[0], todos[2]]],
    ["shareLikes", todos.slice(0, 2)],
  ])("quem olha desliga %s e deixa de ver esse tipo", (campo, esperado) =>
    inRollback(async (tx) => {
      const { eu } = await montar(tx);
      await adulto(tx, eu);
      expect(await resumo(tx, eu)).toEqual(todos);
      await tx
        .update(accountPrivacy)
        .set({ [campo]: false })
        .where(sql`user_id = ${eu}`);
      expect(await resumo(tx, eu)).toEqual(esperado);
    }),
  );

  it.each([
    ["sem data de nascimento", null],
    ["menor de idade", "2015-01-01"],
  ])("quem olha %s só vê o tipo que ligar", (_caso, birthDate) =>
    inRollback(async (tx) => {
      const { eu, titleId } = await montar(tx);
      if (birthDate) {
        await tx.insert(accountPrivacy).values({ userId: eu, birthDate });
      }
      const noTitulo = () =>
        asUser(tx, eu, async (u) => [
          ...(await u.execute(
            sql`select * from app.title_friends(${titleId}::uuid)`,
          )),
        ]);
      const naPrateleira = () =>
        asUser(tx, eu, async (u) => [
          ...(await u.execute(sql`select * from app.friend_shelf('watched')`)),
        ]);
      expect(await feed(tx, eu)).toEqual([]);
      expect(await noTitulo()).toEqual([]);
      expect(await naPrateleira()).toEqual([]);

      await tx
        .insert(accountPrivacy)
        .values({ userId: eu, shareWatched: true })
        .onConflictDoUpdate({
          target: accountPrivacy.userId,
          set: { shareWatched: true },
        });
      expect(await resumo(tx, eu)).toEqual([["watched", null]]);
      expect(await noTitulo()).toEqual([
        expect.objectContaining({ total: 1, half_stars: null }),
      ]);
      expect(await naPrateleira()).toEqual([
        expect.objectContaining({ friend_count: 1, avg_half_stars: null }),
      ]);
    }),
  );
});
