import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import { canAccessSection, type AdminRole } from "@/domain/admin/sections";
import type { AdminSection } from "@/domain/admin/sections";
import { loadStaffRoles } from "@/domain/roles/roles";
import { createRoleRepository } from "@/infra/db/role-repository";
import { withUser } from "@/infra/db/client";
import { getCurrentUser, type CurrentUser } from "../_auth/session";

// Cargos de quem está logado, lidos no servidor a cada requisição (o banco é
// quem sabe: `app.is_admin()` e `app.is_moderator()`). Admin também modera.
// Visitante e conta sem cargo dão lista vazia.
export const loadRoles = cache(async (): Promise<AdminRole[]> => {
  const user = await getCurrentUser();
  if (!user) return [];
  return withUser(user.claims, (tx) =>
    loadStaffRoles({ roles: createRoleRepository(tx) }, user),
  );
});

// Porta de toda página e ação de /admin. Quem não tem cargo para a seção
// recebe "não encontrado", igual a uma rota que não existe. O layout sozinho
// não basta (Server Actions aceitam POST direto): cada página e cada ação
// chamam esta função.
export async function requireAdminSection(
  key: AdminSection["key"],
): Promise<CurrentUser> {
  const [user, roles] = await Promise.all([getCurrentUser(), loadRoles()]);
  if (!user || !canAccessSection(roles, key)) notFound();
  return user;
}
