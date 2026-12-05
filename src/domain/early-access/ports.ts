import type { FeatureState } from "@/contracts/early-access";

export type AccessRequestStatus = "pending" | "approved" | "denied";

export type AccessRequest = {
  userId: string;
  // Só quando o perfil é visível a quem administra (RLS); senão `null`.
  handle: string | null;
  status: AccessRequestStatus;
  createdAt: Date;
};

export type MemberSource = "manual" | "request" | "invite";

export type EarlyAccessMember = {
  userId: string;
  // Só quando o perfil é visível a quem administra (RLS); senão `null`.
  handle: string | null;
  source: MemberSource;
  createdAt: Date;
};

export type EarlyAccessFeature = {
  key: string;
  name: string;
  description: string | null;
  state: FeatureState;
};

// Código de convite como quem administra o vê: nunca o texto nem o hash.
export type InviteCodeSummary = {
  id: string;
  maxUses: number;
  usedCount: number;
  expiresAt: Date | null;
  active: boolean;
  createdAt: Date;
};

// Porta do acesso antecipado, implementada em infra/ (ADR-001). A decisão final
// é sempre do banco (RLS e funções); `isAdmin` serve para o caso de uso dar
// uma resposta clara antes de tentar.
export interface EarlyAccessRepository {
  isAdmin(): Promise<boolean>;
  // Decisão do banco: ligada para quem faz a requisição?
  isFeatureEnabled(key: string): Promise<boolean>;

  listFeatures(): Promise<EarlyAccessFeature[]>;
  // `exists` se a chave já está em uso.
  createFeature(input: {
    key: string;
    name: string;
    description?: string;
  }): Promise<"ok" | "exists">;
  setFeatureState(
    key: string,
    state: FeatureState,
  ): Promise<"ok" | "not_found">;

  grantByHandle(adminId: string, handle: string): Promise<"ok" | "not_found">;
  // Não diz se o e-mail tem conta.
  grantByEmail(email: string): Promise<void>;
  revoke(userId: string): Promise<void>;

  // Quem está no programa (só quem administra enxerga todos; RLS).
  listMembers(): Promise<EarlyAccessMember[]>;
  // Quem está no programa só enxerga a própria linha (RLS).
  isMember(userId: string): Promise<boolean>;
  getRequest(userId: string): Promise<AccessRequestStatus | null>;
  // Um pedido por pessoa; repetir não cria outro.
  createRequest(userId: string): Promise<void>;
  listPendingRequests(): Promise<AccessRequest[]>;
  // Aprovar também coloca a pessoa no programa.
  decideRequest(
    adminId: string,
    userId: string,
    decision: "approved" | "denied",
  ): Promise<"ok" | "not_found" | "already_decided">;

  // Devolve o texto do código, que só existe agora.
  createCode(
    adminId: string,
    input: { maxUses: number; expiresAt?: Date },
  ): Promise<{ id: string; code: string }>;
  deactivateCode(codeId: string): Promise<"ok" | "not_found">;
  listCodes(): Promise<InviteCodeSummary[]>;
  // `code` já normalizado.
  redeem(code: string): Promise<"ok" | "invalid" | "rate_limited">;
}

export type EarlyAccessDeps = { earlyAccess: EarlyAccessRepository };
