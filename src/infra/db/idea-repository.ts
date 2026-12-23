import { sql } from "drizzle-orm";
import type { IdeaOrigin, IdeaStatus } from "@/contracts/idea";
import type { IdeaRepository } from "@/domain/idea/ports";
import type { Db, Tx } from "./client";

// Códigos das funções `app.idea_*` (migration 0082).
const RATE_LIMITED = "IL001";
const LIMIT_NOT_CONFIGURED = "IL002";
const TOO_MANY_PENDING = "IL003";
const FORBIDDEN = "42501";

function pgCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const e = error as { code?: unknown; cause?: { code?: unknown } };
  const code = e.cause?.code ?? e.code;
  return typeof code === "string" ? code : undefined;
}

type Row = {
  id: string;
  title: string;
  description: string | null;
  status: IdeaStatus;
  origin: IdeaOrigin;
  progress: number | null;
  vote_count: number;
  author_handle: string | null;
  created_at: Date;
  status_changed_at: Date;
  shipped_at: Date | null;
  voted: boolean;
};

const toIdea = (r: Row) => ({
  id: r.id,
  title: r.title,
  description: r.description,
  status: r.status,
  origin: r.origin,
  progress: r.progress,
  voteCount: r.vote_count,
  authorHandle: r.author_handle,
  createdAt: new Date(r.created_at),
  statusChangedAt: new Date(r.status_changed_at),
  shippedAt: r.shipped_at ? new Date(r.shipped_at) : null,
  voted: r.voted,
});

type VoteRow = { outcome: string; voted: boolean; vote_count: number };

// Roda dentro do `withUser` (quem escreve) ou no cliente do app (leitura de
// visitante: `app.ideas_list` e `app.idea_get` aceitam as duas). O banco decide
// tudo (visibilidade, voto único, limites, permissão `ideas`).
export function createIdeaRepository(tx: Tx | Db): IdeaRepository {
  // Savepoint: o erro de limite não pode abortar a transação inteira.
  async function guarded<T>(
    run: (sp: Tx) => Promise<T>,
  ): Promise<T | "rate_limited" | "limit_not_configured" | "too_many_pending"> {
    try {
      return await tx.transaction((sp) => run(sp as unknown as Tx));
    } catch (error) {
      const code = pgCode(error);
      if (code === RATE_LIMITED) return "rate_limited";
      if (code === LIMIT_NOT_CONFIGURED) return "limit_not_configured";
      if (code === TOO_MANY_PENDING) return "too_many_pending";
      throw error;
    }
  }

  async function vote(fn: "idea_vote" | "idea_unvote", id: string) {
    const result = await guarded((sp) =>
      sp.execute<VoteRow>(
        fn === "idea_vote"
          ? sql`select * from app.idea_vote(${id}::uuid)`
          : sql`select * from app.idea_unvote(${id}::uuid)`,
      ),
    );
    if (typeof result === "string") {
      return result === "too_many_pending" ? "rate_limited" : result;
    }
    const row = result[0];
    if (!row || row.outcome === "not_found") return "not_found" as const;
    return {
      outcome: row.outcome as "ok" | "closed",
      voted: row.voted,
      voteCount: row.vote_count,
    };
  }

  return {
    async list({ sort, filter, query, limit, offset }) {
      const rows = await tx.execute<Row>(
        sql`select * from app.ideas_list(${sort}, ${filter}, ${query ?? null}, ${limit}::integer, ${offset}::integer)`,
      );
      return rows.map(toIdea);
    },

    async get(id) {
      const rows = await tx.execute<
        Row & {
          is_mine: boolean;
          decline_reason: string | null;
          merged_into_id: string | null;
        }
      >(sql`select * from app.idea_get(${id}::uuid)`);
      const r = rows[0];
      if (!r) return null;
      return {
        ...toIdea(r),
        isMine: r.is_mine,
        declineReason: r.decline_reason,
        mergedIntoId: r.merged_into_id,
      };
    },

    async mine() {
      const rows = await tx.execute<{
        id: string;
        title: string;
        description: string | null;
        status: IdeaStatus;
        vote_count: number;
        decline_reason: string | null;
        merged_into_id: string | null;
        merged_into_title: string | null;
        created_at: Date;
      }>(sql`select * from app.ideas_mine()`);
      return rows.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        status: r.status,
        voteCount: r.vote_count,
        declineReason: r.decline_reason,
        mergedInto:
          r.merged_into_id && r.merged_into_title
            ? { id: r.merged_into_id, title: r.merged_into_title }
            : null,
        createdAt: new Date(r.created_at),
      }));
    },

    async similar(title) {
      const rows = await tx.execute<{
        id: string;
        title: string;
        status: IdeaStatus;
        vote_count: number;
        voted: boolean;
      }>(sql`select * from app.ideas_similar(${title})`);
      return rows.map((r) => ({
        id: r.id,
        title: r.title,
        status: r.status,
        voteCount: r.vote_count,
        voted: r.voted,
      }));
    },

    async suggest({ title, description }) {
      const result = await guarded((sp) =>
        sp.execute<{ outcome: "created" | "duplicate"; id: string }>(
          sql`select * from app.idea_suggest(${title}, ${description ?? null})`,
        ),
      );
      if (typeof result === "string") return result;
      const row = result[0];
      if (!row) throw new Error("app.idea_suggest não devolveu linha");
      return { outcome: row.outcome, id: row.id };
    },

    vote: (id) => vote("idea_vote", id) as ReturnType<IdeaRepository["vote"]>,
    unvote: (id) =>
      vote("idea_unvote", id) as ReturnType<IdeaRepository["unvote"]>,

    async deleteOwn(id) {
      const rows = await tx.execute<{ ok: boolean }>(
        sql`select app.idea_delete_own(${id}::uuid) as ok`,
      );
      return rows[0]?.ok === true;
    },

    async review(input) {
      try {
        const rows = await tx.transaction((sp) =>
          sp.execute<{ ok: boolean }>(
            sql`select app.idea_review(${input.id}::uuid, ${input.status}, ${input.progress ?? null}::integer, ${input.reason ?? null}) as ok`,
          ),
        );
        return rows[0]?.ok === true ? "ok" : "not_found";
      } catch (error) {
        if (pgCode(error) === FORBIDDEN) return "forbidden";
        throw error;
      }
    },

    async queue({ status, limit, offset }) {
      try {
        const rows = await tx.transaction((sp) =>
          sp.execute<
            Omit<Row, "voted"> & {
              decline_reason: string | null;
              merged_into_id: string | null;
              merged_into_title: string | null;
              manual_position: number | null;
            }
          >(
            sql`select * from app.ideas_queue(${status}, ${limit}::integer, ${offset}::integer)`,
          ),
        );
        return rows.map((r) => {
          const { voted: _voted, ...idea } = toIdea({ ...r, voted: false });
          return {
            ...idea,
            declineReason: r.decline_reason,
            mergedInto:
              r.merged_into_id && r.merged_into_title
                ? { id: r.merged_into_id, title: r.merged_into_title }
                : null,
            manualPosition: r.manual_position,
          };
        });
      } catch (error) {
        if (pgCode(error) === FORBIDDEN) return "forbidden";
        throw error;
      }
    },

    async reorder(ids) {
      const list = ids.length
        ? sql`array[${sql.join(
            ids.map((id) => sql`${id}::uuid`),
            sql`, `,
          )}]`
        : sql`'{}'::uuid[]`;
      try {
        const rows = await tx.transaction((sp) =>
          sp.execute<{ ok: boolean }>(
            sql`select app.idea_reorder(${list}) as ok`,
          ),
        );
        return rows[0]?.ok === true ? "ok" : "not_found";
      } catch (error) {
        if (pgCode(error) === FORBIDDEN) return "forbidden";
        throw error;
      }
    },

    async merge(id, intoId) {
      try {
        const rows = await tx.transaction((sp) =>
          sp.execute<{ ok: boolean }>(
            sql`select app.idea_merge(${id}::uuid, ${intoId}::uuid) as ok`,
          ),
        );
        return rows[0]?.ok === true ? "ok" : "not_found";
      } catch (error) {
        if (pgCode(error) === FORBIDDEN) return "forbidden";
        throw error;
      }
    },
  };
}
