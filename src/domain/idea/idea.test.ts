import { describe, expect, it, vi } from "vitest";
import {
  deleteMyIdea,
  listIdeas,
  loadIdeaQueue,
  mergeIdeas,
  reorderIdeas,
  reviewIdea,
  suggestIdea,
  unvoteIdea,
  voteIdea,
} from "./idea";
import { orderIdeas } from "./order";
import type { Idea, IdeaDeps, IdeaRepository } from "./ports";

const ME = { id: "11111111-1111-4111-8111-111111111111" };
const A = "22222222-2222-4222-8222-222222222222";
const B = "33333333-3333-4333-8333-333333333333";

function repo(overrides: Partial<IdeaRepository> = {}): IdeaDeps {
  const unused = vi.fn(async () => {
    throw new Error("não devia chamar");
  });
  return {
    ideas: {
      list: unused,
      get: unused,
      mine: unused,
      similar: unused,
      suggest: unused,
      vote: unused,
      unvote: unused,
      deleteOwn: unused,
      review: unused,
      merge: unused,
      queue: unused,
      reorder: unused,
      ...overrides,
    } as IdeaRepository,
  };
}

const idea = (over: Partial<Idea> & { id: string }): Idea => ({
  title: "Ideia de teste",
  description: null,
  status: "open",
  origin: "community",
  progress: null,
  voteCount: 0,
  authorHandle: null,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  statusChangedAt: new Date("2026-01-01T00:00:00Z"),
  shippedAt: null,
  voted: false,
  ...over,
});

describe("ordem da lista", () => {
  const day = (n: number) => new Date(Date.UTC(2026, 0, n));
  const all = [
    idea({ id: "open-1", voteCount: 5, createdAt: day(3) }),
    idea({ id: "open-2", voteCount: 9, createdAt: day(2) }),
    idea({ id: "open-3", voteCount: 9, createdAt: day(1) }),
    idea({
      id: "dev-low",
      status: "in_development",
      progress: 20,
      voteCount: 50,
    }),
    idea({
      id: "dev-high",
      status: "in_development",
      progress: 80,
      voteCount: 1,
    }),
    idea({ id: "dev-none", status: "in_development", voteCount: 99 }),
    idea({ id: "planned", status: "planned", voteCount: 7, createdAt: day(5) }),
  ];

  it("põe todas as em desenvolvimento no topo, por progresso e votos", () => {
    const ids = orderIdeas(all, "top").map((i) => i.id);
    expect(ids.slice(0, 3)).toEqual(["dev-high", "dev-low", "dev-none"]);
  });

  it("em mais votadas, desempata pela mais antiga", () => {
    const ids = orderIdeas(all, "top").map((i) => i.id);
    expect(ids.slice(3)).toEqual(["open-3", "open-2", "planned", "open-1"]);
  });

  it("em recentes, vem a mais nova primeiro (as em desenvolvimento seguem no topo)", () => {
    const ids = orderIdeas(all, "recent").map((i) => i.id);
    expect(ids.slice(0, 3)).toEqual(["dev-high", "dev-low", "dev-none"]);
    expect(ids.slice(3)).toEqual(["planned", "open-1", "open-2", "open-3"]);
  });
});

describe("listIdeas", () => {
  it("pagina de 20 em 20 e devolve a posição da próxima página", async () => {
    const rows = Array.from({ length: 21 }, (_, i) => idea({ id: `i${i}` }));
    const list = vi.fn(async () => rows);
    const result = await listIdeas(repo({ list }), { cursor: "40" });
    expect(list).toHaveBeenCalledWith({
      sort: "top",
      filter: "all",
      limit: 21,
      offset: 40,
    });
    if (!result.ok) throw new Error("esperava ok");
    expect(result.value.items).toHaveLength(20);
    expect(result.value.nextCursor).toBe("60");
  });

  it("última página não tem próxima e entrada inválida é recusada", async () => {
    const result = await listIdeas(
      repo({ list: async () => [idea({ id: "a" })] }),
      {},
    );
    if (!result.ok) throw new Error("esperava ok");
    expect(result.value.nextCursor).toBeNull();
    for (const bad of [
      { sort: "x" },
      { filter: "declined" },
      { cursor: "-1" },
    ]) {
      expect(await listIdeas(repo(), bad)).toMatchObject({
        error: { code: "INVALID_INPUT" },
      });
    }
  });
});

describe("suggestIdea", () => {
  it("normaliza espaços e envia título e descrição", async () => {
    const suggest = vi.fn(async () => ({ outcome: "created" as const, id: A }));
    const result = await suggestIdea(repo({ suggest }), ME, {
      title: "  Modo   escuro  no app ",
      description: "  Mais conforto à noite ",
    });
    expect(result).toEqual({ ok: true, value: { id: A, created: true } });
    expect(suggest).toHaveBeenCalledWith({
      title: "Modo escuro no app",
      description: "Mais conforto à noite",
    });
  });

  it("recusa título curto ou longo, descrição longa e links", async () => {
    for (const bad of [
      { title: "abc" },
      { title: "a".repeat(81) },
      { title: "Título válido", description: "x".repeat(501) },
      { title: "Veja https://exemplo.com agora" },
      { title: "Título válido", description: "acesse www.exemplo.com" },
      { title: "Título válido", description: "veja exemplo.com" },
      null,
    ]) {
      expect(await suggestIdea(repo(), ME, bad)).toMatchObject({
        error: { code: "INVALID_INPUT" },
      });
    }
  });

  it("título repetido não cria nada e aponta a ideia existente", async () => {
    const result = await suggestIdea(
      repo({ suggest: async () => ({ outcome: "duplicate", id: B }) }),
      ME,
      { title: "Modo escuro" },
    );
    expect(result).toEqual({ ok: true, value: { id: B, created: false } });
  });

  it("traduz os limites do banco", async () => {
    const codes = {
      rate_limited: "RATE_LIMITED",
      too_many_pending: "TOO_MANY_PENDING",
      limit_not_configured: "LIMITS_NOT_CONFIGURED",
    } as const;
    for (const [outcome, code] of Object.entries(codes)) {
      const result = await suggestIdea(
        repo({ suggest: async () => outcome as "rate_limited" }),
        ME,
        { title: "Modo escuro" },
      );
      expect(result).toMatchObject({ error: { code } });
    }
  });
});

describe("votar", () => {
  it("devolve o estado do voto, igual ao votar e ao tirar", async () => {
    const vote = vi.fn(async () => ({
      outcome: "ok" as const,
      voted: true,
      voteCount: 3,
    }));
    const unvote = vi.fn(async () => ({
      outcome: "ok" as const,
      voted: false,
      voteCount: 2,
    }));
    const deps = repo({ vote, unvote });
    expect(await voteIdea(deps, ME, A)).toEqual({
      ok: true,
      value: { voted: true, voteCount: 3 },
    });
    expect(await unvoteIdea(deps, ME, A)).toEqual({
      ok: true,
      value: { voted: false, voteCount: 2 },
    });
  });

  it("recusa id inválido e traduz ideia fechada, inexistente e limite", async () => {
    expect(await voteIdea(repo(), ME, "x")).toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
    const cases = [
      [{ outcome: "closed", voted: false, voteCount: 1 }, "CLOSED"],
      ["not_found", "NOT_FOUND"],
      ["rate_limited", "RATE_LIMITED"],
      ["limit_not_configured", "LIMITS_NOT_CONFIGURED"],
    ] as const;
    for (const [outcome, code] of cases) {
      const result = await voteIdea(
        repo({ vote: async () => outcome as "not_found" }),
        ME,
        A,
      );
      expect(result).toMatchObject({ error: { code } });
    }
  });
});

describe("apagar a própria sugestão", () => {
  it("só quando o banco apagou", async () => {
    expect(
      await deleteMyIdea(repo({ deleteOwn: async () => true }), ME, A),
    ).toEqual({ ok: true, value: {} });
    expect(
      await deleteMyIdea(repo({ deleteOwn: async () => false }), ME, A),
    ).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(await deleteMyIdea(repo(), ME, "x")).toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
  });
});

describe("moderação", () => {
  it("recusar pede motivo e progresso só em desenvolvimento", async () => {
    const review = vi.fn(async () => "ok" as const);
    const deps = repo({ review });
    for (const bad of [
      { id: A, status: "declined" },
      { id: A, status: "open", reason: "porque sim" },
      { id: A, status: "planned", progress: 10 },
      { id: A, status: "in_development", progress: 101 },
      { id: A, status: "merged" },
      { id: A, status: "pending_review" },
    ]) {
      expect(await reviewIdea(deps, ME, bad)).toMatchObject({
        error: { code: "INVALID_INPUT" },
      });
    }
    expect(review).not.toHaveBeenCalled();
    expect(
      await reviewIdea(deps, ME, {
        id: A,
        status: "in_development",
        progress: 40,
      }),
    ).toMatchObject({ ok: true });
    expect(
      await reviewIdea(deps, ME, {
        id: A,
        status: "declined",
        reason: " Fora do escopo ",
      }),
    ).toMatchObject({ ok: true });
    expect(review).toHaveBeenLastCalledWith({
      id: A,
      status: "declined",
      reason: "Fora do escopo",
    });
  });

  it("sem permissão a resposta é proibido; fundir a si mesma é inválido", async () => {
    expect(
      await reviewIdea(repo({ review: async () => "forbidden" }), ME, {
        id: A,
        status: "open",
      }),
    ).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect(
      await mergeIdeas(repo({ merge: async () => "forbidden" }), ME, {
        id: A,
        intoId: B,
      }),
    ).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect(await mergeIdeas(repo(), ME, { id: A, intoId: A })).toMatchObject({
      error: { code: "INVALID_INPUT" },
    });
    expect(
      await mergeIdeas(repo({ merge: async () => "not_found" }), ME, {
        id: A,
        intoId: B,
      }),
    ).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});

describe("fila e ordem manual (#933)", () => {
  it("a ordem manual vem antes dos votos e, em recentes, só em desenvolvimento", () => {
    const rows = [
      { ...idea({ id: "votada", voteCount: 9 }), manualPosition: null },
      { ...idea({ id: "escolhida" }), manualPosition: 1 },
    ];
    expect(orderIdeas(rows, "top").map((i) => i.id)).toEqual([
      "escolhida",
      "votada",
    ]);
    expect(orderIdeas(rows, "recent").map((i) => i.id)).toEqual([
      "votada",
      "escolhida",
    ]);
  });

  it("devolve FORBIDDEN sem a permissão", async () => {
    const forbidden = vi.fn(async () => "forbidden" as const);
    const queue = await loadIdeaQueue(repo({ queue: forbidden }), ME, {
      status: "pending_review",
    });
    const order = await reorderIdeas(repo({ reorder: forbidden }), ME, {
      ids: [A],
    });
    expect(queue.ok || queue.error.code).toBe("FORBIDDEN");
    expect(order.ok || order.error.code).toBe("FORBIDDEN");
  });

  it("recusa lista repetida sem chamar o banco", async () => {
    const result = await reorderIdeas(repo(), ME, { ids: [A, A] });
    expect(result.ok || result.error.code).toBe("INVALID_INPUT");
  });
});
