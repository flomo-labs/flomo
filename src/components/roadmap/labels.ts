import type messages from "@/messages/pt-BR.json";

export type IdeaLabels = (typeof messages)["emBreve"];

// Troca {chave} pelo valor; usado nos textos com título, número ou nome.
export function fill(text: string, values: Record<string, string | number>) {
  return text.replace(/\{(\w+)\}/g, (_, key: string) =>
    String(values[key] ?? ""),
  );
}

export function votesText(labels: IdeaLabels, count: number) {
  return count === 1 ? labels.votesOne : fill(labels.votesMany, { count });
}
