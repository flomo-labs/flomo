import {
  saveBirthDateInputSchema,
  setActivityShareInputSchema,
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

const EMPTY: ActivityPrivacy = {
  birthDate: null,
  watched: null,
  ratings: null,
  likes: null,
  comments: null,
};

function view(row: ActivityPrivacy, today: string): ActivityPrivacyView {
  return { birthDate: row.birthDate, sharing: effectiveSharing(row, today) };
}

// `today` é AAAA-MM-DD (dia do servidor).
export async function getActivityPrivacy(
  deps: ActivityPrivacyDeps,
  user: AuthenticatedUser,
  today: string,
): Promise<ActivityPrivacyView> {
  return view((await deps.privacy.find(user.id)) ?? EMPTY, today);
}

export type SaveBirthDateErrorCode = "INVALID_INPUT" | "BIRTH_DATE_IN_FUTURE";

// Grava (ou apaga) a data de nascimento. Os interruptores já escolhidos
// ficam como estão; os que seguem o padrão passam a seguir a nova idade.
export async function saveBirthDate(
  deps: ActivityPrivacyDeps,
  user: AuthenticatedUser,
  input: unknown,
  today: string,
): Promise<Result<ActivityPrivacyView, SaveBirthDateErrorCode>> {
  const parsed = saveBirthDateInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Confira a data.");
  const { birthDate } = parsed.data;
  if (birthDate !== null && birthDate > today) {
    return fail("BIRTH_DATE_IN_FUTURE", "A data de nascimento é futura.");
  }
  const row = { ...((await deps.privacy.find(user.id)) ?? EMPTY), birthDate };
  await deps.privacy.save(user.id, row);
  return ok(view(row, today));
}

// Liga ou desliga um tipo de atividade. O valor só é gravado quando difere do
// padrão pela idade; igual ao padrão fica nulo, para o padrão acompanhar a
// idade (ex.: ao completar 18 anos).
export async function setActivityShare(
  deps: ActivityPrivacyDeps,
  user: AuthenticatedUser,
  input: unknown,
  today: string,
): Promise<Result<ActivityPrivacyView, "INVALID_INPUT">> {
  const parsed = setActivityShareInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pedido inválido.");
  const { key, value } = parsed.data;
  const current = (await deps.privacy.find(user.id)) ?? EMPTY;
  const adult = isAdult(current.birthDate, today);
  const row = { ...current, [key]: value === adult ? null : value };
  await deps.privacy.save(user.id, row);
  return ok(view(row, today));
}
