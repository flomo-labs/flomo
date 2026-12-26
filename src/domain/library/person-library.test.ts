import { describe, expect, it } from "vitest";
import {
  encodeCursor,
  listPersonLibrary,
  getPersonLibraryOverview,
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
      overview: async () => [],
      page: async (_id, _locale, options) => {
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

describe("getPersonLibraryOverview", () => {
  it("ordena os grupos e tira as notas fechadas", async () => {
    const { d } = deps({ canView: true, showRatings: false }, []);
    d.personLibrary.overview = async () => [
      { mediaType: "movie", status: "watched", total: 1, items: [item(1, 8)] },
      { mediaType: "tv", status: "watching", total: 0, items: [] },
    ];
    const r = await getPersonLibraryOverview(d, VIEWER, { handle: "maria_01" });
    expect(r.ok && r.value.visible && r.value.groups).toMatchObject([
      { mediaType: "tv" },
      { mediaType: "movie", items: [{ halfStars: null }] },
    ]);
  });

  it("fechada não consulta nada", async () => {
    const { d } = deps({ canView: false, showRatings: false }, []);
    d.personLibrary.overview = async () => {
      throw new Error("não devia ler");
    };
    const r = await getPersonLibraryOverview(d, VIEWER, { handle: "maria_01" });
    expect(r.ok && r.value).toEqual({ visible: false });
  });
});
