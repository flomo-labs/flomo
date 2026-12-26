import { getTranslations } from "next-intl/server";

const date = (iso: string) => new Date(`${iso}T12:00:00Z`);
const intl = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", ...options });

export const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);

// "julho" (1 a 12).
export const monthName = (month: number) =>
  intl({ month: "long" }).format(
    date(`2026-${String(month).padStart(2, "0")}-01`),
  );

// "14 de julho".
export const dayLabel = (iso: string) =>
  intl({ day: "numeric", month: "long" }).format(date(iso));

// "domingo" (0) a "sábado" (6). 4/1/2026 é um domingo. `Date.UTC` evita montar
// texto de data, que quebrava no sábado (dia 10).
export const weekdayName = (weekday: number) =>
  intl({ weekday: "long" }).format(Date.UTC(2026, 0, 4 + weekday, 12));

// "inglês, português e coreano", pelos códigos do catálogo.
export function languageList(codes: readonly string[]) {
  const names = new Intl.DisplayNames("pt-BR", { type: "language" });
  return new Intl.ListFormat("pt-BR").format(
    codes.map((code) => names.of(code) ?? code),
  );
}

// Tempo curto: horas cheias, ou minutos quando não chega a uma hora.
export function shortTime(minutes: number) {
  return minutes < 60
    ? { value: minutes, unit: "min" as const }
    : { value: Math.round(minutes / 60), unit: "h" as const };
}

// Tradutor e números dos textos do Rewatch, usados por todos os blocos.
export async function rewatchText() {
  const t = await getTranslations("Rewatch");
  const nf = new Intl.NumberFormat("pt-BR");
  const time = (minutes: number) => {
    const { value, unit } = shortTime(minutes);
    return `${nf.format(value)} ${unit}`;
  };
  // "8 h 40 min".
  const fullTime = (minutes: number) => {
    const rest = minutes % 60;
    if (minutes < 60 || rest === 0) return time(minutes);
    return `${nf.format(Math.floor(minutes / 60))} h ${rest} min`;
  };
  // Nota de 0 a 10 com uma casa: "9,0".
  const score = (value: number) =>
    value.toLocaleString("pt-BR", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  return { t, nf, time, fullTime, score };
}

export type RewatchText = Awaited<ReturnType<typeof rewatchText>>;
