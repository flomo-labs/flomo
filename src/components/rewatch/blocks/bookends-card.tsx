import type { RecapBlocks } from "@/domain/recap/blocks";
import { dayLabel, type RewatchText } from "../format";
import { RewatchCard } from "./rewatch-card";

// Primeiro e último play do ano e as séries terminadas.
export function BookendsCard({
  text: { t },
  bookends,
  finished,
}: {
  text: RewatchText;
  bookends: RecapBlocks["bookends"];
  finished: number;
}) {
  const b = (chunks: React.ReactNode) => <b>{chunks}</b>;
  return (
    <RewatchCard tone="navy" label={t("bookends.label")}>
      {bookends ? (
        <>
          <p>
            {t.rich("bookends.first", {
              b,
              title: bookends.first.name,
              day: dayLabel(bookends.first.day),
            })}
          </p>
          <p>
            {t.rich("bookends.last", {
              b,
              title: bookends.last.name,
              day: dayLabel(bookends.last.day),
            })}
          </p>
        </>
      ) : null}
      {finished > 0 ? (
        <p className="text-sm font-semibold text-rewatch-soft">
          {t("bookends.finished", { count: finished })}
        </p>
      ) : null}
    </RewatchCard>
  );
}
