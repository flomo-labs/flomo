"use server";

import { revalidatePath } from "next/cache";
import {
  actOnReport,
  loadReportQueue,
  type ModerationErrorCode,
} from "@/domain/moderation/moderation";
import type { QueuedReport } from "@/domain/moderation/ports";
import { fail, type Result } from "@/domain/result";
import { withUser } from "@/infra/db/client";
import { createModerationRepository } from "@/infra/db/moderation-repository";
import { getCurrentUser } from "../_auth/session";
import { loadRoles } from "../_early-access/admin";

// Camada fina (ADR-004): resolve o usuário, confere o cargo (Server Actions
// aceitam POST direto) e chama o caso de uso dentro do `withUser` (RLS). A
// permissão `reports`, a autoajuda e a proteção de admin são decisão do banco.

export type ModerationActionResult = Result<
  Record<string, never>,
  ModerationErrorCode | "UNAUTHENTICATED"
>;

export async function moderateReport(
  input: unknown,
): Promise<ModerationActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  }
  if (!(await loadRoles()).includes("moderator")) {
    return fail("FORBIDDEN", "Você não tem permissão para isto.");
  }
  const result = await withUser(user.claims, (tx) =>
    actOnReport({ moderation: createModerationRepository(tx) }, input),
  );
  if (result.ok) revalidatePath("/admin/denuncias");
  return result;
}

// Fila de denúncias abertas; `null` quando a pessoa não tem a permissão
// `reports` (a página dá "não encontrado").
export async function loadQueue(): Promise<QueuedReport[] | null> {
  const user = await getCurrentUser();
  if (!user || !(await loadRoles()).includes("moderator")) return null;
  const result = await withUser(user.claims, (tx) =>
    loadReportQueue({ moderation: createModerationRepository(tx) }),
  );
  return result.ok ? result.value.reports : null;
}
