import type { ProfileSummary } from "@/domain/early-access/ports";
import type messages from "@/messages/pt-BR.json";

export type AdminLabels = (typeof messages)["acessoAntecipado"]["admin"];
export type MyLabels = (typeof messages)["acessoAntecipado"]["me"];

// Troca {chave} pelo valor; usado nos textos com nome, data ou número.
export function fill(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (_, key: string) =>
    String(values[key] ?? ""),
  );
}

// Nome para o leitor de tela e os avisos: nome exibido, senão nome de usuário;
// sem perfil, o começo do id (para as linhas não ficarem idênticas).
export function personName(
  person: { userId: string; profile: ProfileSummary | null },
  labels: AdminLabels,
) {
  const { profile } = person;
  if (profile) return profile.displayName ?? profile.handle;
  return `${labels.noHandle} (${person.userId.slice(0, 8)})`;
}

// Data curta (dd/mm/aaaa) no horário de Brasília, igual em todas as tabelas.
export const formatShortDate = (date: Date) =>
  new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(date);
