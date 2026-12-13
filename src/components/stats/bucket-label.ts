import type { StatsBucket } from "@/domain/stats/values";

// Nomes dos baldes das Estatísticas em pt-BR. `start` é AAAA-MM-DD (dia do
// calendário), lido em UTC para o fuso do aparelho não mudar o dia.
const OPTIONS: Record<
  StatsBucket,
  { full: Intl.DateTimeFormatOptions; short: Intl.DateTimeFormatOptions }
> = {
  day: {
    full: { day: "numeric", month: "long", year: "numeric" },
    short: { day: "numeric", month: "numeric" },
  },
  month: {
    full: { month: "long", year: "numeric" },
    short: { month: "short" },
  },
  year: { full: { year: "numeric" }, short: { year: "numeric" } },
};

function format(start: string, options: Intl.DateTimeFormatOptions) {
  const [y, m, d] = start.split("-").map(Number);
  return new Intl.DateTimeFormat("pt-BR", {
    ...options,
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

// "12 de dezembro de 2026", "dezembro de 2026" ou "2026".
export const bucketFullLabel = (start: string, bucket: StatsBucket) =>
  format(start, OPTIONS[bucket].full);

// "12/12", "dez." ou "2026".
export const bucketShortLabel = (start: string, bucket: StatsBucket) =>
  format(start, OPTIONS[bucket].short);

// Nome da janela no navegador de períodos: "13 a 19 de dez. de 2026" (semana),
// "dezembro de 2026" (mês) ou "2026" (ano).
export function windowLabel(
  range: "week" | "month" | "year",
  from: string,
  to: string,
) {
  if (range === "year") return bucketFullLabel(from, "year");
  if (range === "month") return bucketFullLabel(from, "month");
  const short: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  const start = sameMonth ? String(Number(from.slice(8))) : format(from, short);
  return `${start} a ${format(to, short)} de ${to.slice(0, 4)}`;
}
