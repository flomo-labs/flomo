import { PositionTag } from "@/components/catalog/position-tag";
import { PosterRow } from "@/components/catalog/poster-row";
import type { UpcomingEntry } from "./upcoming-actions";

// Um lançamento (episódio ou filme), na lista "Em breve" e no dia escolhido do
// calendário. No calendário a data já está no título do dia.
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
    >
      <span className="truncate font-semibold">{entry.title}</span>
      <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
        <PositionTag>{entry.tag}</PositionTag>
        {entry.episodeName ? (
          <span className="truncate">{entry.episodeName}</span>
        ) : null}
      </div>
      {dateLabel ? (
        <span className="text-sm text-muted-foreground">{dateLabel}</span>
      ) : null}
    </PosterRow>
  );
}
