import {
  ACTIVITY_SHARE_KEYS,
  type ActivityPrivacy,
  type EffectiveSharing,
} from "@/contracts/activity-privacy";

export const ADULT_AGE = 18;

// `birthDate` e `today` no formato AAAA-MM-DD (dia do servidor). Quem não
// informou a data conta como menor: o padrão fica desligado.
export function isAdult(birthDate: string | null, today: string): boolean {
  if (!birthDate) return false;
  const [y, m, d] = today.split("-").map(Number);
  const limit = `${String(y - ADULT_AGE).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return birthDate <= limit;
}

// Mesma regra de `app.activity_sharing_of` (migration 0054): o interruptor
// gravado vale; nulo cai no padrão pela idade.
export function effectiveSharing(
  privacy: ActivityPrivacy | null,
  today: string,
): EffectiveSharing {
  const adult = isAdult(privacy?.birthDate ?? null, today);
  return Object.fromEntries(
    ACTIVITY_SHARE_KEYS.map((k) => [k, privacy?.[k] ?? adult]),
  ) as EffectiveSharing;
}
