import { DayCount } from "./day-count";
import { Icon } from "@/components/icon";
import { IconButton } from "@/components/ui/icon-button";
import { addDays, weekOf } from "@/lib/calendar-days";
import { cn } from "@/lib/utils";

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", ...options });

const RANGE = format({ day: "numeric", month: "short" });
const WEEKDAY = format({ weekday: "narrow" });

// O calendário no celular: uma semana (domingo a sábado) com setas para as
// vizinhas. Dias que já passaram ficam desabilitados.
export function WeekStrip({
  selected,
  today,
  onSelect,
  countOf,
  dayLabel,
  labels,
}: {
  selected: string;
  today: string;
  onSelect: (day: string) => void;
  countOf: (day: string) => number;
  dayLabel: (day: string) => string;
  labels: { previous: string; next: string };
}) {
  const week = weekOf(selected);
  // Mesmo dia da semana na vizinha, sem cair antes de hoje.
  const move = (days: number) => {
    const day = addDays(selected, days);
    onSelect(day < today ? today : day);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <IconButton
          type="button"
          aria-label={labels.previous}
          disabled={week[0] <= today}
          onClick={() => move(-7)}
        >
          <Icon name="chevronBack" />
        </IconButton>
        <p className="text-sm font-medium" aria-live="polite">
          {RANGE.formatRange(new Date(week[0]), new Date(week[6]))}
        </p>
        <IconButton
          type="button"
          aria-label={labels.next}
          onClick={() => move(7)}
        >
          <Icon name="chevronForward" />
        </IconButton>
      </div>
      <ul className="grid grid-cols-7">
        {week.map((day) => (
          <li key={day} className="flex justify-center">
            <button
              type="button"
              aria-label={dayLabel(day)}
              aria-pressed={day === selected}
              aria-current={day === today ? "date" : undefined}
              disabled={day < today}
              onClick={() => onSelect(day)}
              className={cn(
                "relative flex min-h-touch w-full max-w-touch cursor-pointer flex-col items-center justify-center rounded-full pt-2.5 pb-1.5 outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent",
                day === today && "font-semibold text-accent-text",
                day === selected &&
                  "bg-primary text-primary-foreground hover:bg-primary/80",
              )}
            >
              <span className="text-xs">{WEEKDAY.format(new Date(day))}</span>
              <span className="text-sm">{Number(day.slice(8))}</span>
              <DayCount count={countOf(day)} selected={day === selected} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
