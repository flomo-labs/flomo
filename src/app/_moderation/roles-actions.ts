"use server";

import { revalidatePath } from "next/cache";
import {
  assignModerator as assignModeratorUseCase,
  grantPermission as grantPermissionUseCase,
  listModerators,
  removeModerator as removeModeratorUseCase,
  revokePermission as revokePermissionUseCase,
  type RolesErrorCode,
} from "@/domain/roles/roles";
import type { Moderator } from "@/domain/roles/ports";
import { fail, type Result } from "@/domain/result";
import { withUser } from "@/infra/db/client";
import { createRoleRepository } from "@/infra/db/role-repository";
import { getCurrentUser } from "../_auth/session";
import { loadRoles } from "../_early-access/admin";

// Gestão de moderadores (#804). Camada fina (ADR-004): confere o cargo `admin`
// antes (Server Actions aceitam POST direto), o caso de uso confere de novo e o
// banco decide por último (`app.moderator_*`).

export type RolesActionResult = Result<
  Record<string, never>,
  RolesErrorCode | "UNAUTHENTICATED"
>;

async function runAsAdmin(
  action: (
    deps: Parameters<typeof listModerators>[0],
  ) => Promise<Result<Record<string, never>, RolesErrorCode>>,
): Promise<RolesActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return fail("UNAUTHENTICATED", "Sua sessão expirou. Entre de novo.");
  }
  if (!(await loadRoles()).includes("admin")) {
    return fail("FORBIDDEN", "Você não tem permissão para isto.");
  }
  const result = await withUser(user.claims, (tx) =>
    action({ roles: createRoleRepository(tx) }),
  );
  if (result.ok) revalidatePath("/admin/moderadores");
  return result;
}

export async function assignModerator(
  input: unknown,
): Promise<RolesActionResult> {
  return runAsAdmin((deps) => assignModeratorUseCase(deps, input));
}

export async function removeModerator(
  userId: string,
): Promise<RolesActionResult> {
  return runAsAdmin((deps) => removeModeratorUseCase(deps, userId));
}

export async function grantModeratorPermission(
  input: unknown,
): Promise<RolesActionResult> {
  return runAsAdmin((deps) => grantPermissionUseCase(deps, input));
}

export async function revokeModeratorPermission(
  input: unknown,
): Promise<RolesActionResult> {
  return runAsAdmin((deps) => revokePermissionUseCase(deps, input));
}

// Lista de moderadores; `null` para quem não é `admin` (a página dá "não
// encontrado").
export async function loadModerators(): Promise<Moderator[] | null> {
  const user = await getCurrentUser();
  if (!user || !(await loadRoles()).includes("admin")) return null;
  const result = await withUser(user.claims, (tx) =>
    listModerators({ roles: createRoleRepository(tx) }),
  );
  return result.ok ? result.value.moderators : null;
}
