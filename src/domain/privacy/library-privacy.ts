import {
  setLibraryShareInputSchema,
  type EffectiveLibrarySharing,
  type LibraryPrivacy,
} from "@/contracts/library-privacy";
import { fail, ok, type Result } from "../result";
import type { AuthenticatedUser } from "../user";
import { isAdult } from "./activity-sharing";
import type { LibraryPrivacyDeps } from "./ports";

export type LibraryPrivacyView = {
  hasBirthDate: boolean;
  // O que vale hoje (o gravado ou o padrão).
  sharing: EffectiveLibrarySharing;
};

const EMPTY: LibraryPrivacy = { open: null, ratings: null };

// Mesma regra de `app.library_access` (migrations 0063 e 0066; a regra também depende da biblioteca de quem olha): aberta e com
// notas a partir dos 18 anos; sem data ou menor, fechada e sem notas.
function defaults(birthDate: string | null, today: string) {
  const adult = isAdult(birthDate, today);
  return { open: adult, ratings: adult };
}

function view(
  birthDate: string | null,
  privacy: LibraryPrivacy,
  today: string,
): LibraryPrivacyView {
  const d = defaults(birthDate, today);
  return {
    hasBirthDate: birthDate !== null,
    sharing: {
      open: privacy.open ?? d.open,
      ratings: privacy.ratings ?? d.ratings,
    },
  };
}

// `today` é AAAA-MM-DD (dia do servidor).
export async function getLibraryPrivacy(
  deps: LibraryPrivacyDeps,
  user: AuthenticatedUser,
  today: string,
): Promise<LibraryPrivacyView> {
  const row = await deps.privacy.find(user.id);
  return view(row?.birthDate ?? null, row?.privacy ?? EMPTY, today);
}

// Liga ou desliga um interruptor. O valor só é gravado quando difere do
// padrão; igual ao padrão fica nulo, para o padrão acompanhar a idade.
export async function setLibraryShare(
  deps: LibraryPrivacyDeps,
  user: AuthenticatedUser,
  input: unknown,
  today: string,
): Promise<Result<LibraryPrivacyView, "INVALID_INPUT">> {
  const parsed = setLibraryShareInputSchema.safeParse(input);
  if (!parsed.success) return fail("INVALID_INPUT", "Pedido inválido.");
  const { key, value } = parsed.data;
  const row = await deps.privacy.find(user.id);
  const birthDate = row?.birthDate ?? null;
  const next: LibraryPrivacy = { ...(row?.privacy ?? EMPTY) };
  next[key] = value === defaults(birthDate, today)[key] ? null : value;
  await deps.privacy.save(user.id, next);
  return ok(view(birthDate, next, today));
}
