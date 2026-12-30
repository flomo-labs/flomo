import {
  createFeatureInputSchema,
  createInviteCodeInputSchema,
  decideRequestInputSchema,
  deactivateInviteCodeInputSchema,
  featureKeySchema,
  grantAccessInputSchema,
  redeemInviteCodeInputSchema,
  revokeAccessInputSchema,
  setFeatureStateInputSchema,
} from "@/contracts/early-access";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import { stateSince } from "./state-since";
import type {
  AccessRequest,
  AccessRequestStatus,
  EarlyAccessDeps,
  EarlyAccessFeature,
  EarlyAccessMember,
  InviteCodeSummary,
} from "./ports";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

// Acesso antecipado (#449). Regras em docs/regras-de-negocio.md, seção Acesso
// antecipado. A decisão de quem vê o quê é do banco (RLS e `app.feature_enabled`);
// aqui se valida a entrada, se checa o papel de quem administra para dar uma
// resposta clara e se traduz o resultado.

export type EarlyAccessErrorCode =
  | "INVALID_INPUT"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "ALREADY_EXISTS"
  | "ALREADY_DECIDED"
  | "CANNOT_DECIDE_OWN_REQUEST"
  | "INVALID_CODE"
  | "RATE_LIMITED";

type Fail<C extends EarlyAccessErrorCode> = Result<never, C>;

async function adminOnly(
  deps: EarlyAccessDeps,
): Promise<Fail<"FORBIDDEN"> | null> {
  return (await deps.earlyAccess.isAdmin())
    ? null
    : fail("FORBIDDEN", "Só quem administra pode fazer isto.");
}

// A funcionalidade está liberada para quem pergunta? Visitante (sem usuário) e
// chave inválida dão `false`: desligada por padrão.
export async function isFeatureEnabled(
  deps: EarlyAccessDeps,
  user: AuthenticatedUser | null,
  key: string,
): Promise<boolean> {
  if (!user || !featureKeySchema.safeParse(key).success) return false;
  return deps.earlyAccess.isFeatureEnabled(key);
}

export async function listFeatures(
  deps: EarlyAccessDeps,
): Promise<
  Result<
    { features: (EarlyAccessFeature & { since: Date | null })[] },
    "FORBIDDEN"
  >
> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const features = await deps.earlyAccess.listFeatures();
  const changes = await deps.earlyAccess.listFeatureStateChanges();
  return ok({
    features: features.map((f) => ({
      ...f,
      since: stateSince(
        f.state,
        changes.filter((c) => c.key === f.key),
      ),
    })),
  });
}

export async function createFeature(
  deps: EarlyAccessDeps,
  input: unknown,
): Promise<
  Result<
    Record<string, never>,
    "INVALID_INPUT" | "FORBIDDEN" | "ALREADY_EXISTS"
  >
> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = createFeatureInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Funcionalidade inválida.");
  if ((await deps.earlyAccess.createFeature(parsed.data)) === "exists") {
    return fail(
      "ALREADY_EXISTS",
      "Já existe uma funcionalidade com esta chave.",
    );
  }
  return ok({});
}

// Muda o estado (`off`, `early_access` ou `all`). `all` é a liberação a todos,
// depois da janela de testes.
export async function setFeatureState(
  deps: EarlyAccessDeps,
  input: unknown,
): Promise<
  Result<Record<string, never>, "INVALID_INPUT" | "FORBIDDEN" | "NOT_FOUND">
> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = setFeatureStateInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Estado inválido.");
  const result = await deps.earlyAccess.setFeatureState(
    parsed.data.key,
    parsed.data.state,
  );
  if (result === "not_found") {
    return fail("NOT_FOUND", "Funcionalidade não encontrada.");
  }
  return ok({});
}

// Quem está no programa (só para quem administra).
export async function listMembers(
  deps: EarlyAccessDeps,
): Promise<Result<{ members: EarlyAccessMember[] }, "FORBIDDEN">> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  return ok({ members: await deps.earlyAccess.listMembers() });
}

// Liberar por handle ou por e-mail. Por e-mail a resposta é a mesma exista
// ou não a conta.
export async function grantAccess(
  deps: EarlyAccessDeps,
  admin: AuthenticatedUser,
  input: unknown,
): Promise<
  Result<Record<string, never>, "INVALID_INPUT" | "FORBIDDEN" | "NOT_FOUND">
> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = grantAccessInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pessoa inválida.");
  if ("email" in parsed.data) {
    await deps.earlyAccess.grantByEmail(parsed.data.email);
    return ok({});
  }
  const result = await deps.earlyAccess.grantByHandle(
    admin.id,
    parsed.data.handle,
  );
  if (result === "not_found") {
    return fail("NOT_FOUND", "Perfil não encontrado.");
  }
  return ok({});
}

// Revoga (não falha se a pessoa não estava no programa). Vale na próxima
// requisição.
export async function revokeAccess(
  deps: EarlyAccessDeps,
  input: unknown,
): Promise<Result<Record<string, never>, "INVALID_INPUT" | "FORBIDDEN">> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = revokeAccessInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pessoa inválida.");
  await deps.earlyAccess.revoke(parsed.data.userId);
  return ok({});
}

// Pedir acesso: um pedido por pessoa; quem já pediu vê o estado do pedido.
export async function requestAccess(
  deps: EarlyAccessDeps,
  user: AuthenticatedUser,
): Promise<Result<{ status: AccessRequestStatus }, never>> {
  const current = await deps.earlyAccess.getRequest(user.id);
  if (current) return ok({ status: current });
  // Quem já está no programa (liberado ou por código) não precisa pedir.
  if (await deps.earlyAccess.isMember(user.id)) {
    return ok({ status: "approved" });
  }
  await deps.earlyAccess.createRequest(user.id);
  return ok({ status: "pending" });
}

// Estado do pedido de quem pergunta (`null` = nunca pediu).
export async function getMyAccessRequest(
  deps: EarlyAccessDeps,
  user: AuthenticatedUser,
): Promise<Result<{ status: AccessRequestStatus | null }, never>> {
  return ok({ status: await deps.earlyAccess.getRequest(user.id) });
}

export async function listPendingRequests(
  deps: EarlyAccessDeps,
): Promise<Result<{ requests: AccessRequest[] }, "FORBIDDEN">> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  return ok({ requests: await deps.earlyAccess.listPendingRequests() });
}

// Aprovar ou recusar o pedido de outra pessoa; nunca o próprio.
export async function decideRequest(
  deps: EarlyAccessDeps,
  admin: AuthenticatedUser,
  input: unknown,
): Promise<
  Result<
    Record<string, never>,
    | "INVALID_INPUT"
    | "FORBIDDEN"
    | "NOT_FOUND"
    | "ALREADY_DECIDED"
    | "CANNOT_DECIDE_OWN_REQUEST"
  >
> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = decideRequestInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pedido inválido.");
  if (parsed.data.userId === admin.id) {
    return fail(
      "CANNOT_DECIDE_OWN_REQUEST",
      "Você não pode decidir o próprio pedido.",
    );
  }
  const result = await deps.earlyAccess.decideRequest(
    admin.id,
    parsed.data.userId,
    parsed.data.decision,
  );
  if (result === "not_found") {
    return fail("NOT_FOUND", "Pedido não encontrado.");
  }
  if (result === "already_decided") {
    return fail("ALREADY_DECIDED", "Este pedido já foi decidido.");
  }
  return ok({});
}

// Cria o código; o texto só aparece nesta resposta.
export async function createInviteCode(
  deps: EarlyAccessDeps,
  admin: AuthenticatedUser,
  input: unknown,
): Promise<
  Result<{ id: string; code: string }, "INVALID_INPUT" | "FORBIDDEN">
> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = createInviteCodeInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Código inválido.");
  return ok(await deps.earlyAccess.createCode(admin.id, parsed.data));
}

export async function deactivateInviteCode(
  deps: EarlyAccessDeps,
  input: unknown,
): Promise<
  Result<Record<string, never>, "INVALID_INPUT" | "FORBIDDEN" | "NOT_FOUND">
> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  const parsed = deactivateInviteCodeInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Código inválido.");
  if (
    (await deps.earlyAccess.deactivateCode(parsed.data.codeId)) === "not_found"
  ) {
    return fail("NOT_FOUND", "Código não encontrado.");
  }
  return ok({});
}

export async function listInviteCodes(
  deps: EarlyAccessDeps,
): Promise<Result<{ codes: InviteCodeSummary[] }, "FORBIDDEN">> {
  const denied = await adminOnly(deps);
  if (denied) return denied;
  return ok({ codes: await deps.earlyAccess.listCodes() });
}

// Resgatar um código. Código com formato errado, inexistente, desativado,
// vencido ou esgotado dão a mesma resposta (INVALID_CODE).
export async function redeemInviteCode(
  deps: EarlyAccessDeps,
  input: unknown,
): Promise<Result<Record<string, never>, "INVALID_CODE" | "RATE_LIMITED">> {
  const parsed = redeemInviteCodeInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_CODE", "Código inválido.");
  const result = await deps.earlyAccess.redeem(parsed.data.code);
  if (result === "rate_limited") {
    return fail("RATE_LIMITED", RATE_LIMITED_MESSAGE);
  }
  if (result === "invalid") return fail("INVALID_CODE", "Código inválido.");
  return ok({});
}
