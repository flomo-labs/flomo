import { z } from "zod";
import {
  grantPermissionInputSchema,
  MODERATOR_PERMISSIONS,
  type ModeratorPermission,
} from "@/contracts/moderation";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import type { Moderator, RolesDeps, StaffRole } from "./ports";

// Papel de moderador (#671). Regras em docs/regras-de-negocio.md, seção
// Moderação. O banco decide (RLS, `app.moderator_assign` e `app.moderator_remove`);
// aqui se valida a entrada e se dá uma resposta clara antes de tentar.

// Só o formato: quem existe e pode receber o cargo é decisão do banco.
const handleInputSchema = z.string().trim().toLowerCase().min(1).max(40);

export type RolesErrorCode = "INVALID_INPUT" | "FORBIDDEN" | "NOT_FOUND";

// Cargos de quem pergunta, já com a regra de que `admin` também modera.
// Visitante e pessoa sem cargo dão lista vazia.
export async function loadStaffRoles(
  deps: RolesDeps,
  user: AuthenticatedUser | null,
): Promise<StaffRole[]> {
  if (!user) return [];
  if (await deps.roles.isAdmin()) return ["admin", "moderator"];
  return (await deps.roles.isModerator()) ? ["moderator"] : [];
}

async function adminOnly(deps: RolesDeps) {
  return (await deps.roles.isAdmin())
    ? null
    : fail("FORBIDDEN", "Só quem administra pode fazer isto.");
}

export async function listModerators(
  deps: RolesDeps,
): Promise<Result<{ moderators: Moderator[] }, "FORBIDDEN">> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  return ok({ moderators: await deps.roles.listModerators() });
}

export async function assignModerator(
  deps: RolesDeps,
  input: unknown,
): Promise<Result<Record<string, never>, RolesErrorCode>> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = handleInputSchema.safeParse(input);
  if (!parsed.success)
    return fail("INVALID_INPUT", "Nome de usuário inválido.");
  const result = await deps.roles.assignModerator(parsed.data);
  if (result === "self") {
    return fail("FORBIDDEN", "Não é possível mudar o próprio cargo.");
  }
  if (result === "not_found") {
    return fail("NOT_FOUND", "Pessoa não encontrada ou já tem outro cargo.");
  }
  return ok({});
}

export async function removeModerator(
  deps: RolesDeps,
  userId: string,
): Promise<Result<Record<string, never>, RolesErrorCode>> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  if (!z.uuid().safeParse(userId).success) {
    return fail("INVALID_INPUT", "Pessoa inválida.");
  }
  const result = await deps.roles.removeModerator(userId);
  if (result === "self") {
    return fail("FORBIDDEN", "Não é possível mudar o próprio cargo.");
  }
  if (result === "not_found") {
    return fail("NOT_FOUND", "Moderador não encontrado.");
  }
  return ok({});
}

// Permissões de quem pergunta: admin tem todas; moderador, as que recebeu;
// visitante e pessoa sem papel, nenhuma.
export async function loadPermissions(
  deps: RolesDeps,
  user: AuthenticatedUser | null,
): Promise<ModeratorPermission[]> {
  if (!user) return [];
  if (await deps.roles.isAdmin()) return [...MODERATOR_PERMISSIONS];
  return deps.roles.myPermissions();
}

export async function grantPermission(
  deps: RolesDeps,
  input: unknown,
): Promise<Result<Record<string, never>, RolesErrorCode>> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = grantPermissionInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Permissão inválida.");
  const { userId, permission } = parsed.data;
  if ((await deps.roles.grantPermission(userId, permission)) === "not_found") {
    return fail("NOT_FOUND", "Moderador não encontrado.");
  }
  return ok({});
}

export async function revokePermission(
  deps: RolesDeps,
  input: unknown,
): Promise<Result<Record<string, never>, RolesErrorCode>> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = grantPermissionInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Permissão inválida.");
  const { userId, permission } = parsed.data;
  if ((await deps.roles.revokePermission(userId, permission)) === "not_found") {
    return fail("NOT_FOUND", "A pessoa não tinha essa permissão.");
  }
  return ok({});
}
