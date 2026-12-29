import type { FeatureState } from "@/contracts/early-access";
import type {
  AccessRequestStatus,
  EarlyAccessDeps,
  EarlyAccessFeature,
  FeatureStateChange,
  InviteCodeSummary,
} from "./ports";

// Acesso antecipado em memória para os testes de domínio (sem banco). Imita o
// que o banco garante: só admin passa em `isAdmin`; estado `early_access` só
// vale para quem está no programa.
export function createFakeEarlyAccess(world: {
  currentUserId: string;
  admins?: string[];
  handles?: Record<string, string>;
  emails?: Record<string, string>;
}) {
  const features = new Map<string, EarlyAccessFeature>();
  const members = new Set<string>();
  const requests = new Map<string, AccessRequestStatus>();
  const codes: (InviteCodeSummary & { code: string })[] = [];
  const changes: FeatureStateChange[] = [];
  let attempts = 0;
  let maxAttempts = Infinity;

  const state = {
    features,
    members,
    requests,
    codes,
    setMaxAttempts(n: number) {
      maxAttempts = n;
    },
  };

  const deps: EarlyAccessDeps = {
    earlyAccess: {
      async isAdmin() {
        return (world.admins ?? []).includes(world.currentUserId);
      },
      async isFeatureEnabled(key) {
        const f = features.get(key);
        if (!f) return false;
        if (f.state === "all") return true;
        return f.state === "early_access" && members.has(world.currentUserId);
      },
      async listFeatures() {
        return [...features.values()];
      },
      async listFeatureStateChanges() {
        return [...changes];
      },
      async createFeature(input) {
        if (features.has(input.key)) return "exists";
        features.set(input.key, {
          key: input.key,
          name: input.name,
          description: input.description ?? null,
          state: "off" as FeatureState,
        });
        return "ok";
      },
      async setFeatureState(key, next) {
        const f = features.get(key);
        if (!f) return "not_found";
        if (f.state !== next) {
          changes.push({ key, from: f.state, to: next, at: new Date() });
        }
        f.state = next;
        return "ok";
      },
      async grantByHandle(_adminId, handle) {
        const id = world.handles?.[handle];
        if (!id) return "not_found";
        members.add(id);
        return "ok";
      },
      async grantByEmail(email) {
        const id = world.emails?.[email];
        if (id) members.add(id);
      },
      async revoke(userId) {
        members.delete(userId);
      },
      async listMembers() {
        return [...members].map((userId) => ({
          userId,
          profile: null,
          source: "manual" as const,
          createdAt: new Date(0),
        }));
      },
      async isMember(userId) {
        return members.has(userId);
      },
      async getRequest(userId) {
        return requests.get(userId) ?? null;
      },
      async createRequest(userId) {
        if (!requests.has(userId)) requests.set(userId, "pending");
      },
      async listPendingRequests() {
        return [...requests]
          .filter(([, status]) => status === "pending")
          .map(([userId, status]) => ({
            userId,
            profile: null,
            status,
            createdAt: new Date(0),
          }));
      },
      async decideRequest(_adminId, userId, decision) {
        const current = requests.get(userId);
        if (!current) return "not_found";
        if (current !== "pending") return "already_decided";
        requests.set(userId, decision);
        if (decision === "approved") members.add(userId);
        return "ok";
      },
      async createCode(_adminId, input) {
        const id = crypto.randomUUID();
        const code = `CODE${codes.length.toString().padStart(8, "0")}`;
        codes.push({
          id,
          code,
          maxUses: input.maxUses,
          usedCount: 0,
          expiresAt: input.expiresAt ?? null,
          active: true,
          createdAt: new Date(0),
        });
        return { id, code };
      },
      async deactivateCode(codeId) {
        const c = codes.find((x) => x.id === codeId);
        if (!c) return "not_found";
        c.active = false;
        return "ok";
      },
      async listCodes() {
        return codes.map((c) => ({
          id: c.id,
          maxUses: c.maxUses,
          usedCount: c.usedCount,
          expiresAt: c.expiresAt,
          active: c.active,
          createdAt: c.createdAt,
        }));
      },
      async redeem(code) {
        if (++attempts > maxAttempts) return "rate_limited";
        if (members.has(world.currentUserId)) return "ok";
        const c = codes.find((x) => x.code === code);
        if (
          !c ||
          !c.active ||
          c.usedCount >= c.maxUses ||
          (c.expiresAt && c.expiresAt <= new Date())
        ) {
          return "invalid";
        }
        c.usedCount++;
        members.add(world.currentUserId);
        return "ok";
      },
    },
  };

  return { deps, state };
}
