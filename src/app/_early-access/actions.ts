"use server";

import { revalidatePath } from "next/cache";
import {
  createInviteCode as createInviteCodeUseCase,
  deactivateInviteCode as deactivateInviteCodeUseCase,
  decideRequest as decideRequestUseCase,
  grantAccess as grantAccessUseCase,
  redeemInviteCode as redeemInviteCodeUseCase,
  requestAccess as requestAccessUseCase,
  revokeAccess as revokeAccessUseCase,
  setFeatureState as setFeatureStateUseCase,
  type EarlyAccessErrorCode,
} from "@/domain/early-access/early-access";
import type { EarlyAccessDeps } from "@/domain/early-access/ports";
import { fail, type Result } from "@/domain/result";
import { createEarlyAccessRepository } from "@/infra/db/early-access-repository";
import { withUser } from "@/infra/db/client";
import { getCurrentUser, type CurrentUser } from "../_auth/session";
import { loadRoles } from "./admin";
import {
  ACCOUNT_RESTRICTED,
  guardRestriction,
} from "../_moderation/restriction-guard";

// Camada fina (ADR-004): resolve o usuário, confere o cargo quando a ação é de
// administração (antes do caso de uso, que confere de novo, e do banco, que
// decide por último) e chama o caso de uso dentro do `withUser` (RLS). Server
// Actions aceitam POST direto, então cada ação confere por conta própria.

export type EarlyAccessActionResult<T = Record<string, never>> = Result<
  T,
  EarlyAccessErrorCode | "UNAUTHENTICATED" | typeof ACCOUNT_RESTRICTED
>;

const ADMIN_PATH = "/admin/acesso-antecipado";
const MY_PATH = "/configuracoes/acesso-antecipado";

async function run<T>(
  useCase: (
    deps: EarlyAccessDeps,
    user: CurrentUser,
  ) => Promise<Result<T, EarlyAccessErrorCode>>,
  options: { admin: boolean; revalidate: string[] },
): Promise<EarlyAccessActionResult<T>> {
  const user = await getCurrentUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  }
  if (options.admin && !(await loadRoles()).includes("admin")) {
    return fail("FORBIDDEN", "Só quem administra pode fazer isto.");
  }
  const result = await guardRestriction(user, () =>
    withUser(user.claims, (tx) =>
      useCase({ earlyAccess: createEarlyAccessRepository(tx) }, user),
    ),
  );
  if (result.ok) for (const path of options.revalidate) revalidatePath(path);
  return result;
}

const admin = { admin: true, revalidate: [ADMIN_PATH] };

export async function setFeatureState(input: unknown) {
  return run((deps) => setFeatureStateUseCase(deps, input), admin);
}

export async function grantAccess(input: unknown) {
  return run((deps, user) => grantAccessUseCase(deps, user, input), admin);
}

export async function revokeAccess(input: unknown) {
  return run((deps) => revokeAccessUseCase(deps, input), admin);
}

export async function decideRequest(input: unknown) {
  return run((deps, user) => decideRequestUseCase(deps, user, input), admin);
}

export async function createInviteCode(input: unknown) {
  return run((deps, user) => createInviteCodeUseCase(deps, user, input), admin);
}

export async function deactivateInviteCode(input: unknown) {
  return run((deps) => deactivateInviteCodeUseCase(deps, input), admin);
}

export async function requestAccess() {
  return run((deps, user) => requestAccessUseCase(deps, user), {
    admin: false,
    revalidate: [MY_PATH, ADMIN_PATH],
  });
}

export async function redeemInviteCode(input: unknown) {
  return run((deps) => redeemInviteCodeUseCase(deps, input), {
    admin: false,
    revalidate: [MY_PATH, ADMIN_PATH],
  });
}
