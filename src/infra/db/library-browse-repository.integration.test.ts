import { afterAll, describe, expect, it } from "vitest";
import {
  getLibraryOverview,
  type LibraryBrowseDeps,
  listLibraryPage,
} from "@/domain/library/browse-library";
import { listLibrary } from "@/domain/library/list-library";
import type { Tx } from "./client";
import {
  asUser,
  closeTestDb,
  createUser,
  inRollback,
} from "./integration-test-utils";
import { createLibraryBrowseRepository } from "./library-browse-repository";
import { createLibraryRepository } from "./library-repository";
import { titles, titleTranslations, userTitles, watchEvents } from "./schema";

afterAll(closeTestDb);

const NOW = new Date("2026-10-16T15:00:00Z");

async function addTitle(
  tx: Tx,
  userId: string,
  name: string,
  options: {
    mediaType?: "tv" | "movie";
    status?: string;
    hidden?: boolean;
    translated?: string;
  } = {},
) {
  const [title] = await tx
    .insert(titles)
    .values({ mediaType: options.mediaType ?? "movie", originalTitle: name })
    .returning({ id: titles.id });
  if (options.translated) {
    await tx.insert(titleTranslations).values({
      titleId: title.id,
      locale: "pt-BR",
      title: options.translated,
    });
  }
  await tx.insert(userTitles).values({
    userId,
    titleId: title.id,
    status: options.status ?? "watchlist",
    hidden: options.hidden ?? false,
  });
  return title.id;
}

function run<T>(
  tx: Tx,
  userId: string,
  fn: (deps: LibraryBrowseDeps, user: { id: string }) => Promise<T>,
) {
  return asUser(tx, userId, (utx) =>
    fn(
      { libraryBrowse: createLibraryBrowseRepository(utx), now: () => NOW },
      { id: userId },
    ),
  );
}

// Percorre todas as páginas, como a tela faz ao rolar.
async function allPages(tx: Tx, userId: string, input: object) {
  const ids: string[] = [];
  let cursor: string | undefined;
  do {
    const result = await run(tx, userId, (deps, user) =>
      listLibraryPage(deps, user, { ...input, cursor }),
    );
    if (!result.ok) throw new Error(result.error.code);
    ids.push(...result.value.items.map((i) => i.titleId));
    cursor = result.value.nextCursor ?? undefined;
  } while (cursor);
  return ids;
}

describe("Biblioteca em partes no banco", () => {
  it("as páginas trazem cada título uma vez, na ordem da Biblioteca", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const ids: string[] = [];
      for (let n = 0; n < 7; n++) {
        ids.push(await addTitle(tx, user, `Filme ${n}`));
      }
      // Dentro da transação as datas empatam (desempate por id). Uma marcação
      // põe o título na frente.
      await tx.insert(watchEvents).values({
        userId: user,
        titleId: ids[3],
        watchedAtPrecision: "unknown",
        source: "backfill",
      });

      const whole = await asUser(tx, user, async (utx) =>
        listLibrary(
          { library: createLibraryRepository(utx), now: () => NOW },
          { id: user },
          {},
        ),
      );
      const paged = await allPages(tx, user, { limit: 2 });
      expect(paged).toEqual(whole.ok && whole.value.map((i) => i.titleId));
      expect(new Set(paged).size).toBe(7);
      expect(paged[0]).toBe(ids[3]);
    }));

  it("recorta por tipo, situação e ocultos, e busca sem acento", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const other = await createUser(tx);
      const series = await addTitle(tx, user, "Dark", {
        mediaType: "tv",
        status: "watching",
      });
      const amelie = await addTitle(tx, user, "Le Fabuleux Destin", {
        translated: "O Fabuloso Destino de Amélie",
      });
      const hidden = await addTitle(tx, user, "Oculto 100%", { hidden: true });
      await addTitle(tx, other, "Amélie de outra pessoa");

      const ids = (input: object) => allPages(tx, user, input);
      expect(await ids({ mediaType: "tv" })).toEqual([series]);
      expect(await ids({ status: "watchlist" })).toEqual([amelie]);
      expect(await ids({ hidden: true })).toEqual([hidden]);
      expect(await ids({ query: "  AMELIE " })).toEqual([amelie]);
      expect(await ids({ query: "fabuleux" })).toEqual([amelie]);
      expect(await ids({ query: "%" })).toEqual([]);
      expect(await ids({ query: "%", hidden: true })).toEqual([hidden]);
      expect(await ids({ query: "" })).toHaveLength(2);
    }));

  it("visão geral: total e primeiros de cada situação, sem ocultos", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const other = await createUser(tx);
      for (let n = 0; n < 14; n++) await addTitle(tx, user, `Filme ${n}`);
      await addTitle(tx, user, "Visto", { status: "watched" });
      await addTitle(tx, user, "Série", { mediaType: "tv", status: "paused" });
      await addTitle(tx, user, "Oculto", { hidden: true });
      await addTitle(tx, other, "Alheio", { status: "watching" });

      const result = await run(tx, user, (deps, u) =>
        getLibraryOverview(deps, u, {}),
      );
      const groups = result.ok ? result.value : [];
      expect(
        groups.map((g) => [g.mediaType, g.status, g.total, g.items.length]),
      ).toEqual([
        ["tv", "paused", 1, 1],
        ["movie", "watchlist", 14, 12],
        ["movie", "watched", 1, 1],
      ]);
      expect(groups[0].items[0].progress).toEqual({ watched: 0, released: 0 });
      // Os 12 da visão geral são os 12 primeiros da grade.
      const grid = await allPages(tx, user, {
        mediaType: "movie",
        status: "watchlist",
      });
      expect(groups[1].items.map((i) => i.titleId)).toEqual(grid.slice(0, 12));
    }));

  it("não lê a biblioteca de outro usuário, mesmo pedindo o id dele", () =>
    inRollback(async (tx) => {
      const user = await createUser(tx);
      const other = await createUser(tx);
      await addTitle(tx, other, "Alheio");
      const result = await asUser(tx, user, (utx) =>
        createLibraryBrowseRepository(utx).page(other, "pt-BR", "2026-10-16", {
          hidden: false,
          limit: 10,
        }),
      );
      expect(result.items).toEqual([]);
    }));
});
