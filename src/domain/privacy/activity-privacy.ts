import {
  ACTIVITY_SHARE_KEYS,
  saveActivityPrivacyInputSchema,
  type ActivityPrivacy,
  type EffectiveSharing,
} from "@/contracts/activity-privacy";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import { effectiveSharing, isAdult } from "./activity-sharing";
import type { ActivityPrivacyDeps } from "./ports";

export type ActivityPrivacyView = {
  birthDate: string | null;
  // O que vale hoje para cada tipo (o gravado ou o padrão pela idade).
  sharing: EffectiveSharing;
};

// `today` é AAAA-MM-DD (dia do servidor).
export async function getActivityPrivacy(
  deps: ActivityPrivacyDeps,
  user: AuthenticatedUser,
  today: string,
): Promise<ActivityPrivacyView> {
  const row = await deps.privacy.find(user.id);
  return {
    birthDate: row?.birthDate ?? null,
    sharing: effectiveSharing(row, today),
  };
}

export type SaveActivityPrivacyErrorCode =
  | "INVALID_INPUT"
  | "BIRTH_DATE_IN_FUTURE";

// Grava a data e os interruptores. O que a pessoa escolheu só vira valor
// gravado quando difere do padrão pela idade; igual ao padrão fica nulo, para
// o padrão continuar valendo (ex.: ao completar 18 anos).
export async function saveActivityPrivacy(
  deps: ActivityPrivacyDeps,
  user: AuthenticatedUser,
  input: unknown,
  today: string,
): Promise<Result<ActivityPrivacyView, SaveActivityPrivacyErrorCode>> {
  const parsed = saveActivityPrivacyInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Confira os dados.");
  const { birthDate, ...chosen } = parsed.data;
  if (birthDate !== null && birthDate > today) {
    return fail("BIRTH_DATE_IN_FUTURE", "A data de nascimento é futura.");
  }
  const adult = isAdult(birthDate, today);
  const privacy: ActivityPrivacy = {
    birthDate,
    watched: null,
    ratings: null,
    likes: null,
    comments: null,
  };
  for (const key of ACTIVITY_SHARE_KEYS) {
    privacy[key] = chosen[key] === adult ? null : chosen[key];
  }
  await deps.privacy.save(user.id, privacy);
  return ok({ birthDate, sharing: effectiveSharing(privacy, today) });
}
