// Rótulo do item visto: a partir de 2 vezes, a contagem entra no texto
// ("Assistido 3×") e o leitor de tela lê por extenso ("Assistido 3 vezes").
export function watchedLabel(
  labels: {
    watched: string;
    watchedTimes: string;
    watchedTimesSpoken: string;
  },
  { dateLabel, records }: { dateLabel: string; records: unknown[] },
): { text: string; spoken: string | undefined } {
  const count = records.length;
  if (count < 2) {
    return { text: `${labels.watched} · ${dateLabel}`, spoken: undefined };
  }
  const fill = (template: string) =>
    `${template.replace("{count}", String(count))} · ${dateLabel}`;
  return {
    text: fill(labels.watchedTimes),
    spoken: fill(labels.watchedTimesSpoken),
  };
}
