import { PosterRow } from "@/components/catalog/poster-row";
import type { UpcomingEntry } from "./upcoming-actions";

// Um lançamento (episódio ou filme), na lista "Em breve" e no dia escolhido do
// calendário, na mesma linha da fila (#1216): a data fica no lugar do botão de
// marcar. No calendário a data já está no título do dia.
export function UpcomingCard({
  entry,
  dateLabel,
}: {
  entry: UpcomingEntry;
  dateLabel?: string;
}) {
  return (
    <PosterRow
      href={`/titulo/${entry.titleId}`}
      posterPath={entry.posterPath}
      posterAlt={entry.posterAlt}
      size="sm"
      centered
      plain
      trailing={
        dateLabel ? (
          <span className="shrink-0 text-sm font-semibold text-accent-text">
            {dateLabel}
          </span>
        ) : null
      }
    >
      <span className="truncate font-semibold">{entry.title}</span>
      <span className="truncate text-sm text-muted-foreground">
        {[entry.tag, entry.episodeName].filter(Boolean).join(" · ")}
      </span>
    </PosterRow>
  );
}
