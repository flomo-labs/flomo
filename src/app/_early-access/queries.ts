import "server-only";
import {
  getMyAccessRequest,
  listFeatures,
  listInviteCodes,
  listMembers,
  listPendingRequests,
} from "@/domain/early-access/early-access";
import type { AccessRequestStatus } from "@/domain/early-access/ports";
import { createEarlyAccessRepository } from "@/infra/db/early-access-repository";
import { withUser } from "@/infra/db/client";
import type { CurrentUser } from "../_auth/session";

// Tudo da tela de administração numa transação. Cada caso de uso confere o
// cargo; se algum disser FORBIDDEN, devolve `null` (a página dá "não
// encontrado").
export async function loadAdminData(user: CurrentUser) {
  return withUser(user.claims, async (tx) => {
    const deps = { earlyAccess: createEarlyAccessRepository(tx) };
    const [features, members, requests, codes] = [
      await listFeatures(deps),
      await listMembers(deps),
      await listPendingRequests(deps),
      await listInviteCodes(deps),
    ];
    if (!features.ok || !members.ok || !requests.ok || !codes.ok) return null;
    const now = Date.now();
    return {
      features: features.value.features.map((f) => ({
        ...f,
        days: f.since
          ? Math.floor((now - f.since.getTime()) / 86_400_000)
          : null,
      })),
      members: members.value.members,
      requests: requests.value.requests,
      codes: codes.value.codes.map((c) => ({
        ...c,
        expired: c.expiresAt ? c.expiresAt.getTime() < now : false,
      })),
    };
  });
}

// Estado do acesso de quem está logado: pedido (ou `null`) e se já está no
// programa. Sem selo: só a própria pessoa vê, nas Configurações.
export async function loadMyAccess(
  user: CurrentUser,
): Promise<{ request: AccessRequestStatus | null; member: boolean }> {
  return withUser(user.claims, async (tx) => {
    const repo = createEarlyAccessRepository(tx);
    const request = await getMyAccessRequest({ earlyAccess: repo }, user);
    return {
      request: request.ok ? request.value.status : null,
      member: await repo.isMember(user.id),
    };
  });
}
