import type { LibraryPrivacy } from "@/contracts/library-privacy";
import type { ActivityPrivacy } from "@/contracts/activity-privacy";

export interface ActivityPrivacyRepository {
  // A linha do próprio usuário (RLS); `null` se ainda não existe.
  find(userId: string): Promise<ActivityPrivacy | null>;
  save(userId: string, privacy: ActivityPrivacy): Promise<void>;
}

export type ActivityPrivacyDeps = { privacy: ActivityPrivacyRepository };

export interface LibraryPrivacyRepository {
  // Os interruptores da biblioteca e a data de nascimento (só para o padrão
  // pela idade) do próprio usuário (RLS); `null` se ainda não há linha.
  find(
    userId: string,
  ): Promise<{ birthDate: string | null; privacy: LibraryPrivacy } | null>;
  // Grava só os dois interruptores (a data e os da atividade não mudam).
  save(userId: string, privacy: LibraryPrivacy): Promise<void>;
}

export type LibraryPrivacyDeps = { privacy: LibraryPrivacyRepository };
