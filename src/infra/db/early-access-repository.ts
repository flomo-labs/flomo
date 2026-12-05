import { createHash, randomBytes } from "node:crypto";
import { desc, eq, sql } from "drizzle-orm";
import type {
  AccessRequestStatus,
  EarlyAccessRepository,
  MemberSource,
} from "@/domain/early-access/ports";
import type { Tx } from "./client";
import {
  earlyAccessCodes,
  earlyAccessFeatures,
  earlyAccessMembers,
  earlyAccessRequests,
  profiles,
} from "./schema";

// Sem letras e números que se confundem (0/O, 1/I), 32 símbolos: um byte
// aleatório com `& 31` escolhe um símbolo sem viés.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateCode(): string {
  const bytes = randomBytes(12);
  return Array.from(bytes, (b) => CODE_ALPHABET[b & 31]).join("");
}

// O banco guarda só o SHA-256 (hexadecimal) do código normalizado
// (maiúsculas, sem separadores), como em `early_access_codes.code_hash`.
function hashCode(normalized: string): string {
  return createHash("sha256").update(normalized).digest("hex");
}

// O código do Postgres vem em `cause` (erro do Drizzle) ou no próprio erro.
function pgCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const e = error as { code?: unknown; cause?: { code?: unknown } };
  const code = e.cause?.code ?? e.code;
  return typeof code === "string" ? code : undefined;
}

// Recebe a transação do `withUser`, nunca o cliente direto (ADR-003). Quem pode
// o quê é decidido pelo banco (migrations 0042 a 0044): este repositório não
// confere papel.
export function createEarlyAccessRepository(tx: Tx): EarlyAccessRepository {
  return {
    async isAdmin() {
      const [row] = await tx.execute<{ ok: boolean }>(
        sql`select app.is_admin() as ok`,
      );
      return row?.ok === true;
    },

    async isFeatureEnabled(key) {
      const [row] = await tx.execute<{ ok: boolean }>(
        sql`select app.feature_enabled(${key}) as ok`,
      );
      return row?.ok === true;
    },

    async listFeatures() {
      const rows = await tx
        .select()
        .from(earlyAccessFeatures)
        .orderBy(earlyAccessFeatures.key);
      return rows.map((r) => ({
        key: r.key,
        name: r.name,
        description: r.description,
        state: r.state as "off" | "early_access" | "all",
      }));
    },

    async createFeature(input) {
      const rows = await tx
        .insert(earlyAccessFeatures)
        .values({
          key: input.key,
          name: input.name,
          description: input.description ?? null,
        })
        .onConflictDoNothing({ target: earlyAccessFeatures.key })
        .returning({ key: earlyAccessFeatures.key });
      return rows.length ? "ok" : "exists";
    },

    async setFeatureState(key, state) {
      const rows = await tx
        .update(earlyAccessFeatures)
        .set({ state })
        .where(eq(earlyAccessFeatures.key, key))
        .returning({ key: earlyAccessFeatures.key });
      return rows.length ? "ok" : "not_found";
    },

    async grantByHandle(adminId, handle) {
      // `profile_card` acha também perfis privados, que o RLS esconderia.
      const [row] = await tx.execute<{ id: string }>(
        sql`select id from app.profile_card(${handle})`,
      );
      if (!row) return "not_found";
      await tx
        .insert(earlyAccessMembers)
        .values({ userId: row.id, source: "manual", grantedBy: adminId })
        .onConflictDoNothing({ target: earlyAccessMembers.userId });
      return "ok";
    },

    async grantByEmail(email) {
      await tx.execute(sql`select app.early_access_grant_by_email(${email})`);
    },

    async revoke(userId) {
      await tx
        .delete(earlyAccessMembers)
        .where(eq(earlyAccessMembers.userId, userId));
    },

    async listMembers() {
      const rows = await tx
        .select({
          userId: earlyAccessMembers.userId,
          source: earlyAccessMembers.source,
          createdAt: earlyAccessMembers.createdAt,
          handle: profiles.handle,
        })
        .from(earlyAccessMembers)
        .leftJoin(profiles, eq(profiles.id, earlyAccessMembers.userId))
        .orderBy(desc(earlyAccessMembers.createdAt));
      return rows.map((r) => ({
        userId: r.userId,
        handle: r.handle,
        source: r.source as MemberSource,
        createdAt: r.createdAt,
      }));
    },

    async isMember(userId) {
      const [row] = await tx
        .select({ userId: earlyAccessMembers.userId })
        .from(earlyAccessMembers)
        .where(eq(earlyAccessMembers.userId, userId))
        .limit(1);
      return Boolean(row);
    },

    async getRequest(userId) {
      const [row] = await tx
        .select({ status: earlyAccessRequests.status })
        .from(earlyAccessRequests)
        .where(eq(earlyAccessRequests.userId, userId))
        .limit(1);
      return (row?.status as AccessRequestStatus | undefined) ?? null;
    },

    async createRequest(userId) {
      await tx
        .insert(earlyAccessRequests)
        .values({ userId })
        .onConflictDoNothing({ target: earlyAccessRequests.userId });
    },

    async listPendingRequests() {
      const rows = await tx
        .select({
          userId: earlyAccessRequests.userId,
          status: earlyAccessRequests.status,
          createdAt: earlyAccessRequests.createdAt,
          handle: profiles.handle,
        })
        .from(earlyAccessRequests)
        .leftJoin(profiles, eq(profiles.id, earlyAccessRequests.userId))
        .where(eq(earlyAccessRequests.status, "pending"))
        .orderBy(earlyAccessRequests.createdAt);
      return rows.map((r) => ({
        userId: r.userId,
        handle: r.handle,
        status: r.status as AccessRequestStatus,
        createdAt: r.createdAt,
      }));
    },

    async decideRequest(adminId, userId, decision) {
      const decided = await tx
        .update(earlyAccessRequests)
        .set({ status: decision, decidedBy: adminId, decidedAt: new Date() })
        .where(
          sql`${earlyAccessRequests.userId} = ${userId} and ${earlyAccessRequests.status} = 'pending'`,
        )
        .returning({ userId: earlyAccessRequests.userId });
      if (!decided.length) {
        const [existing] = await tx
          .select({ userId: earlyAccessRequests.userId })
          .from(earlyAccessRequests)
          .where(eq(earlyAccessRequests.userId, userId))
          .limit(1);
        return existing ? "already_decided" : "not_found";
      }
      if (decision === "approved") {
        await tx
          .insert(earlyAccessMembers)
          .values({ userId, source: "request", grantedBy: adminId })
          .onConflictDoNothing({ target: earlyAccessMembers.userId });
      }
      return "ok";
    },

    async createCode(adminId, input) {
      const code = generateCode();
      const [row] = await tx
        .insert(earlyAccessCodes)
        .values({
          codeHash: hashCode(code),
          maxUses: input.maxUses,
          expiresAt: input.expiresAt ?? null,
          createdBy: adminId,
        })
        .returning({ id: earlyAccessCodes.id });
      return { id: row.id, code };
    },

    async deactivateCode(codeId) {
      const rows = await tx
        .update(earlyAccessCodes)
        .set({ active: false })
        .where(eq(earlyAccessCodes.id, codeId))
        .returning({ id: earlyAccessCodes.id });
      return rows.length ? "ok" : "not_found";
    },

    async listCodes() {
      const rows = await tx
        .select({
          id: earlyAccessCodes.id,
          maxUses: earlyAccessCodes.maxUses,
          usedCount: earlyAccessCodes.usedCount,
          expiresAt: earlyAccessCodes.expiresAt,
          active: earlyAccessCodes.active,
          createdAt: earlyAccessCodes.createdAt,
        })
        .from(earlyAccessCodes)
        .orderBy(desc(earlyAccessCodes.createdAt));
      return rows;
    },

    async redeem(code) {
      try {
        // Savepoint: o erro do limite não pode abortar a transação inteira.
        const rows = await tx.transaction((sp) =>
          sp.execute<{ ok: boolean }>(
            sql`select app.early_access_redeem(${hashCode(code)}) as ok`,
          ),
        );
        return rows[0]?.ok === true ? "ok" : "invalid";
      } catch (error) {
        if (pgCode(error) === "EA001") return "rate_limited";
        throw error;
      }
    },
  };
}
