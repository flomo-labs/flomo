import type { WatchedAtPrecision } from "../library/values";

// Data curta da imagem ("10 dez."), no fuso do Brasil. O ano só aparece quando
// não é o atual. Nulo quando o registro não tem data.
const TIME_ZONE = "America/Sao_Paulo";

export function storyDateLabel(
  watchedAt: Date | null,
  precision: WatchedAtPrecision,
  now: Date,
): string | null {
  if (!watchedAt || precision === "unknown") return null;
  const part = (date: Date, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: TIME_ZONE,
      ...options,
    }).format(date);
  const year = part(watchedAt, { year: "numeric" });
  if (precision === "year") return `em ${year}`;
  const month = `${part(watchedAt, { month: "short" }).replace(".", "")}.`;
  if (precision === "month") return `em ${month} ${year}`;
  const day = `${part(watchedAt, { day: "numeric" })} ${month}`;
  return year === part(now, { year: "numeric" }) ? day : `${day} ${year}`;
}
