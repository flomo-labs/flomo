import type { ActivityPrivacy } from "@/contracts/activity-privacy";

export interface ActivityPrivacyRepository {
  // A linha do próprio usuário (RLS); `null` se ainda não existe.
  find(userId: string): Promise<ActivityPrivacy | null>;
  save(userId: string, privacy: ActivityPrivacy): Promise<void>;
}

export type ActivityPrivacyDeps = { privacy: ActivityPrivacyRepository };
