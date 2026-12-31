import { Icon } from "@/components/icon";

// Episódio numa rodada anterior (#91): só consulta, com a data do registro.
export function PastRoundMark({
  dateLabel,
  watchedLabel,
  unwatchedLabel,
}: {
  // Nulo quando o episódio não foi visto naquela rodada.
  dateLabel: string | null;
  watchedLabel: string;
  unwatchedLabel: string;
}) {
  return (
    <>
      {dateLabel === null ? (
        <span className="size-touch shrink-0 self-center rounded-full border-[1.5px] border-dashed border-border">
          <span className="sr-only">{unwatchedLabel}</span>
        </span>
      ) : (
        <>
          <span className="grid size-touch shrink-0 place-items-center self-center rounded-full bg-muted text-muted-foreground">
            <Icon name="check" aria-hidden className="size-5" />
            <span className="sr-only">{watchedLabel}</span>
          </span>
          <p className="w-full text-sm text-muted-foreground">{dateLabel}</p>
        </>
      )}
    </>
  );
}
