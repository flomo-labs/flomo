import type messages from "@/messages/pt-BR.json";

export type AdminLabels = (typeof messages)["acessoAntecipado"]["admin"];
export type MyLabels = (typeof messages)["acessoAntecipado"]["me"];

// Troca {chave} pelo valor; usado nos textos com nome, data ou número.
export function fill(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (_, key: string) =>
    String(values[key] ?? ""),
  );
}

// Nome de quem aparece nas listas da administração. Perfil privado não mostra
// handle a quem administra: o começo do id diferencia as linhas.
export function personName(
  person: { userId: string; handle: string | null },
  labels: AdminLabels,
) {
  return person.handle ?? `${labels.noHandle} (${person.userId.slice(0, 8)})`;
}
