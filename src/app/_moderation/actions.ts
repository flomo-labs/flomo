"use server";

import * as Sentry from "@sentry/nextjs";
import { revalidatePath } from "next/cache";
import {
  actOnReport,
  clearReportedProfile,
  loadOpenContests,
  loadReportQueue,
  markNoticesSeen,
  removeModeratedAvatar,
  reviewContest,
  submitContest,
  type ContestErrorCode,
  type ModerationErrorCode,
} from "@/domain/moderation/moderation";
import type {
  OpenContest,
  OpenSanctionContest,
  QueuedReport,
  SanctionAccount,
  SanctionHistoryItem,
} from "@/domain/moderation/ports";
import {
  applySanction,
  findSanctionAccount,
  liftSanction,
  loadOpenSanctionContests,
  loadRestrictedAccounts,
  loadSanctionHistory,
  type SanctionErrorCode,
} from "@/domain/moderation/sanctions";
import { fail, ok, type Result } from "@/domain/result";
import { withUser } from "@/infra/db/client";
import { createModerationRepository } from "@/infra/db/moderation-repository";
import { createAvatarStorage } from "@/infra/storage/supabase/avatars";
import { getCurrentUser } from "../_auth/session";
import { loadRoles } from "../_early-access/admin";
import { scheduleNotificationEmails } from "../_email/notification-emails";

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
  if (result.ok) {
    revalidatePath("/admin/denuncias");
    scheduleNotificationEmails();
  }
  return result;
}

// Limpa conteúdo ofensivo do perfil denunciado (#817). `avatarFileKept` avisa
// que a foto saiu do perfil mas o arquivo não pôde ser apagado (ver
// docs/moderacao-manual.md).
export async function moderateProfile(
  input: unknown,
): Promise<
  Result<{ avatarFileKept: boolean }, ModerationErrorCode | "UNAUTHENTICATED">
> {
  const user = await getCurrentUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  }
  if (!(await loadRoles()).includes("moderator")) {
    return fail("FORBIDDEN", "Você não tem permissão para isto.");
  }
  const result = await withUser(user.claims, (tx) =>
    clearReportedProfile({ moderation: createModerationRepository(tx) }, input),
  );
  if (!result.ok) return result;
  let avatarFileKept = false;
  const { avatarOwnerId } = result.value;
  if (avatarOwnerId) {
    const file = await removeModeratedAvatar(
      createAvatarStorage(),
      avatarOwnerId,
    );
    if (!file.removed) {
      avatarFileKept = true;
      Sentry.captureException(file.error);
    }
  }
  revalidatePath("/admin/denuncias");
  scheduleNotificationEmails();
  return ok({ avatarFileKept });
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

// Aviso e contestação (#799).

export type ContestActionResult = Result<
  Record<string, never>,
  ContestErrorCode | "UNAUTHENTICATED"
>;

// A pessoa moderada contesta uma ação sobre o próprio conteúdo; o banco confere
// que a ação é dela.
export async function contestModeration(
  input: unknown,
): Promise<ContestActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  }
  const result = await withUser(user.claims, (tx) =>
    submitContest({ moderation: createModerationRepository(tx) }, input),
  );
  if (result.ok) revalidatePath("/avisos-da-moderacao");
  return result;
}

// Quem tem a permissão `reports` decide a contestação; o banco confere quem
// agiu, a autoajuda e a proteção de admin.
export async function decideContest(
  input: unknown,
): Promise<ContestActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  }
  if (!(await loadRoles()).includes("moderator")) {
    return fail("FORBIDDEN", "Você não tem permissão para isto.");
  }
  const result = await withUser(user.claims, (tx) =>
    reviewContest({ moderation: createModerationRepository(tx) }, input),
  );
  if (result.ok) {
    revalidatePath("/admin/denuncias");
    scheduleNotificationEmails();
  }
  return result;
}

// Contestações abertas e o id de quem está logado (a tela esconde a decisão de
// quem agiu); `null` sem a permissão `reports`.
export async function loadContestQueue(): Promise<{
  contests: OpenContest[];
  currentUserId: string;
} | null> {
  const user = await getCurrentUser();
  if (!user || !(await loadRoles()).includes("moderator")) return null;
  const result = await withUser(user.claims, (tx) =>
    loadOpenContests({ moderation: createModerationRepository(tx) }),
  );
  return result.ok
    ? { contests: result.value.contests, currentUserId: user.id }
    : null;
}

// Chamada ao abrir a tela de avisos: apaga o ponto do menu.
export async function markModerationNoticesSeen(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  await withUser(user.claims, (tx) =>
    markNoticesSeen({ moderation: createModerationRepository(tx) }),
  );
  revalidatePath("/", "layout");
}

// Sanções (#801). O banco confere a permissão `sanctions`, banimento só por
// admin, autoajuda e proteção de admin; aqui só o login e o cargo.

export type SanctionActionResult = Result<
  Record<string, never>,
  SanctionErrorCode | "UNAUTHENTICATED"
>;

async function sanctionActor() {
  const user = await getCurrentUser();
  if (!user) return { error: "UNAUTHENTICATED" as const };
  if (!(await loadRoles()).includes("moderator")) {
    return { error: "FORBIDDEN" as const };
  }
  return { user };
}

function denied(error: "UNAUTHENTICATED" | "FORBIDDEN") {
  return error === "UNAUTHENTICATED"
    ? fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.")
    : fail("FORBIDDEN", "Você não tem permissão para isto.");
}

// Aplicar e desfazer mudam a fila de denúncias e as contas restritas (#964).
function revalidateSanctionScreens() {
  revalidatePath("/admin/denuncias");
  revalidatePath("/admin/contas");
}

export async function sanctionUser(
  input: unknown,
): Promise<SanctionActionResult> {
  const actor = await sanctionActor();
  if (!actor.user) return denied(actor.error);
  const { user } = actor;
  const result = await withUser(user.claims, (tx) =>
    applySanction({ moderation: createModerationRepository(tx) }, input),
  );
  if (result.ok) {
    revalidateSanctionScreens();
    scheduleNotificationEmails();
  }
  return result;
}

export async function liftUserSanction(
  input: unknown,
): Promise<SanctionActionResult> {
  const actor = await sanctionActor();
  if (!actor.user) return denied(actor.error);
  const { user } = actor;
  const result = await withUser(user.claims, (tx) =>
    liftSanction({ moderation: createModerationRepository(tx) }, input),
  );
  if (result.ok) revalidateSanctionScreens();
  return result;
}

// Histórico de sanções de uma pessoa, para quem aplica decidir a próxima;
// `null` sem a permissão `sanctions`.
export async function loadUserSanctionHistory(
  userId: string,
): Promise<SanctionHistoryItem[] | null> {
  const actor = await sanctionActor();
  if (!actor.user) return null;
  const { user } = actor;
  const result = await withUser(user.claims, (tx) =>
    loadSanctionHistory({ moderation: createModerationRepository(tx) }, userId),
  );
  return result.ok ? result.value.history : null;
}

// Contestações de sanção abertas; `null` sem a permissão `sanctions` (a seção
// some da tela de denúncias).
export async function loadSanctionContestQueue(): Promise<{
  contests: OpenSanctionContest[];
  currentUserId: string;
} | null> {
  const actor = await sanctionActor();
  if (!actor.user) return null;
  const { user } = actor;
  const result = await withUser(user.claims, (tx) =>
    loadOpenSanctionContests({ moderation: createModerationRepository(tx) }),
  );
  return result.ok
    ? { contests: result.value.contests, currentUserId: user.id }
    : null;
}

// Sanção sem denúncia (#963): acha a conta pelo nome de usuário. O banco
// confere a permissão `sanctions`.
export async function findAccountToSanction(
  handle: unknown,
): Promise<
  Result<
    { account: SanctionAccount },
    "INVALID_INPUT" | "FORBIDDEN" | "NOT_FOUND" | "UNAUTHENTICATED"
  >
> {
  const actor = await sanctionActor();
  if (!actor.user) return denied(actor.error);
  return withUser(actor.user.claims, (tx) =>
    findSanctionAccount({ moderation: createModerationRepository(tx) }, handle),
  );
}

// Contas com suspensão ou banimento em vigor, uma página por vez; `null` sem a
// permissão `sanctions`.
export async function loadRestrictedAccountList(
  offset: unknown = 0,
): Promise<{ accounts: SanctionAccount[]; hasMore: boolean } | null> {
  const actor = await sanctionActor();
  if (!actor.user) return null;
  const result = await withUser(actor.user.claims, (tx) =>
    loadRestrictedAccounts(
      { moderation: createModerationRepository(tx) },
      offset,
    ),
  );
  return result.ok ? result.value : null;
}
