import { describe, expect, it } from "vitest";
import {
  encodeCursor,
  listPersonLibrary,
  listWholePersonLibrary,
  type PersonLibraryDeps,
  type PersonLibraryItem,
} from "./person-library";

const VIEWER = { id: "11111111-0000-4000-8000-000000000001" };
const OWNER = "22222222-0000-4000-8000-000000000002";
const item = (n: number, halfStars: number | null): PersonLibraryItem => ({
  titleId: `33333333-0000-4000-8000-00000000000${n}`,
  mediaType: "movie",
  status: "watched",
  title: `Filme ${n}`,
  posterPath: null,
  progressPercent: null,
  seriesEnded: false,
  halfStars,
});

function deps(
  access: { canView: boolean; showRatings: boolean },
  items: PersonLibraryItem[],
) {
  const calls: unknown[] = [];
  const d: PersonLibraryDeps = {
    profiles: {
      findByHandle: async (handle) =>
        handle === "maria_01"
          ? {
              id: OWNER,
              handle,
              displayName: null,
              bio: null,
              avatarUrl: null,
              isPrivate: false,
              canSeeDetails: true,
            }
          : null,
    },
    personLibrary: {
      getAccess: async () => access,
      list: async (_id, _locale, options) => {
        calls.push(options);
        const page = items.slice(0, options.limit);
        const last = page.at(-1);
        return {
          items: page,
          hasMore: items.length > options.limit,
          last: last
            ? {
                sortAt: "2026-01-01 10:00:00.123456+00",
                updatedAt: "2026-01-01 10:00:00+00",
                titleId: last.titleId,
              }
            : null,
        };
      },
    },
  };
  return { d, calls };
}

describe("listPersonLibrary", () => {
  it("perfil inexistente", async () => {
    const { d } = deps({ canView: true, showRatings: true }, []);
    const r = await listPersonLibrary(d, VIEWER, { handle: "ninguem" });
    expect(r).toMatchObject({
      ok: false,
      error: { code: "PROFILE_NOT_FOUND" },
    });
  });

  it("fechada não consulta a lista", async () => {
    const { d, calls } = deps({ canView: false, showRatings: false }, [
      item(1, 5),
    ]);
    const r = await listPersonLibrary(d, VIEWER, { handle: "Maria_01 " });
    expect(r).toEqual({ ok: true, value: { visible: false } });
    expect(calls).toHaveLength(0);
  });

  it("sem notas visíveis, tira a nota mesmo que o repositório devolva", async () => {
    const { d } = deps({ canView: true, showRatings: false }, [item(1, 7)]);
    const r = await listPersonLibrary(d, VIEWER, { handle: "maria_01" });
    expect(r.ok && r.value.visible && r.value.items[0].halfStars).toBeNull();
  });

  it("só traz cursor quando há mais títulos depois da página", async () => {
    const { d } = deps({ canView: true, showRatings: true }, [
      item(1, 9),
      item(2, null),
      item(3, null),
    ]);
    const full = await listPersonLibrary(d, VIEWER, {
      handle: "maria_01",
      limit: 2,
    });
    expect(full.ok && full.value.visible && full.value.nextCursor).toBe(
      encodeCursor({
        sortAt: "2026-01-01 10:00:00.123456+00",
        updatedAt: "2026-01-01 10:00:00+00",
        titleId: item(2, null).titleId,
      }),
    );
    // Uma página cheia que é exatamente o fim da biblioteca não oferece mais.
    const exact = await listPersonLibrary(d, VIEWER, {
      handle: "maria_01",
      limit: 3,
    });
    expect(
      exact.ok && exact.value.visible && exact.value.nextCursor,
    ).toBeNull();
    const partial = await listPersonLibrary(d, VIEWER, {
      handle: "maria_01",
      limit: 5,
    });
    expect(
      partial.ok && partial.value.visible && partial.value.nextCursor,
    ).toBeNull();
  });

  it("cursor e filtros inválidos são recusados", async () => {
    const { d } = deps({ canView: true, showRatings: true }, []);
    for (const input of [
      { handle: "maria_01", cursor: "lixo" },
      { handle: "maria_01", cursor: "a|b|c" },
      { handle: "maria_01", status: "hidden" },
      { handle: "maria_01", limit: 500 },
      { handle: "maria_01", limit: 100 },
    ]) {
      expect(await listPersonLibrary(d, VIEWER, input)).toMatchObject({
        ok: false,
        error: { code: "INVALID_INPUT" },
      });
    }
  });
});

describe("listWholePersonLibrary", () => {
  it("junta todas as páginas, sem repetir nem pular", async () => {
    const all = Array.from({ length: 205 }, (_, n) => ({
      ...item(1, 7),
      titleId: `33333333-0000-4000-8000-${String(n).padStart(12, "0")}`,
    }));
    const { d } = deps({ canView: true, showRatings: false }, all);
    const cursors: (string | undefined)[] = [];
    d.personLibrary.list = async (_id, _locale, { limit, cursor }) => {
      cursors.push(cursor?.titleId);
      const from = cursor
        ? all.findIndex((i) => i.titleId === cursor.titleId) + 1
        : 0;
      const page = all.slice(from, from + limit);
      return {
        items: page,
        hasMore: from + limit < all.length,
        last: {
          sortAt: "2026-01-01 10:00:00+00",
          updatedAt: "2026-01-01 10:00:00+00",
          titleId: page.at(-1)!.titleId,
        },
      };
    };
    const r = await listWholePersonLibrary(d, VIEWER, { handle: "maria_01" });
    const items = r.ok && r.value.visible ? r.value.items : [];
    expect(items.map((i) => i.titleId)).toEqual(all.map((i) => i.titleId));
    expect(items.every((i) => i.halfStars === null)).toBe(true);
    expect(cursors).toEqual([undefined, all[98].titleId, all[197].titleId]);
  });

  it("fechada não consulta a lista", async () => {
    const { d, calls } = deps({ canView: false, showRatings: false }, []);
    const r = await listWholePersonLibrary(d, VIEWER, { handle: "maria_01" });
    expect(r).toEqual({ ok: true, value: { visible: false } });
    expect(calls).toHaveLength(0);
  });
});
