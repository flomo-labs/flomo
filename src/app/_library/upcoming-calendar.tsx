"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { DayButton, type DayButtonProps } from "react-day-picker";
import { PosterRowGroup } from "@/components/catalog/poster-row-group";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { cardVariants } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { weekOf } from "@/lib/calendar-days";
import { cn } from "@/lib/utils";
import { DayCount } from "./day-count";
import { loadUpcomingMonth, type UpcomingDayEntry } from "./upcoming-actions";
import { UpcomingCard } from "./upcoming-card";
import { WeekStrip } from "./week-strip";

export type UpcomingCalendarLabels = {
  today: string;
  previousWeek: string;
  nextWeek: string;
  oneRelease: string;
  // Com "{count}".
  manyReleases: string;
  emptyDay: string;
  failed: string;
  retry: string;
};

const LONG_DATE = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});

// O DayPicker trabalha com `Date` no fuso do navegador.
const toLocal = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
};
const pad = (value: number) => String(value).padStart(2, "0");
const fromLocal = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// A contagem chega ao dia do mês por contexto: o componente do DayPicker
// precisa ser sempre o mesmo, senão os dias são recriados e o foco se perde.
const CountContext = createContext<(day: string) => number>(() => 0);

function CountedDayButton({ children, ...props }: DayButtonProps) {
  const countOf = useContext(CountContext);
  return (
    <DayButton {...props}>
      {children}
      <DayCount
        count={countOf(fromLocal(props.day.date))}
        selected={Boolean(props.modifiers.selected)}
      />
    </DayButton>
  );
}

// Calendário de lançamentos (#742): o mês no desktop, a semana no celular (só
// CSS decide) e, ao lado ou embaixo, o que sai no dia escolhido. Cada mês é
// pedido uma vez, quando aparece na tela. `today` é o dia no fuso do catálogo.
export function UpcomingCalendar({
  today,
  labels,
}: {
  today: string;
  labels: UpcomingCalendarLabels;
}) {
  const [selected, setSelected] = useState(today);
  // Por mês (AAAA-MM): os lançamentos, ou `null` quando a leitura falhou.
  const [months, setMonths] = useState<
    Record<string, UpcomingDayEntry[] | null>
  >({});
  const requested = useRef(new Set<string>());

  const load = useCallback((month: string) => {
    if (requested.current.has(month)) return;
    requested.current.add(month);
    loadUpcomingMonth(month)
      .catch(() => null)
      .then((entries) =>
        setMonths((current) => ({ ...current, [month]: entries })),
      );
  }, []);

  // O mês do dia escolhido e os da semana dele, que pode atravessar a virada.
  const month = selected.slice(0, 7);
  const wanted = [
    ...new Set([month, ...weekOf(selected).map((day) => day.slice(0, 7))]),
  ]
    .filter((value) => value >= today.slice(0, 7))
    .join();
  useEffect(() => {
    wanted.split(",").forEach(load);
  }, [wanted, load]);

  // Falha em qualquer mês na tela, também no que só aparece na semana.
  const failed = wanted.split(",").filter((value) => months[value] === null);
  function retry() {
    failed.forEach((value) => requested.current.delete(value));
    setMonths((current) => {
      const next = { ...current };
      failed.forEach((value) => delete next[value]);
      return next;
    });
    failed.forEach(load);
  }

  const entriesOf = (day: string) =>
    months[day.slice(0, 7)]?.filter((entry) => entry.date === day) ?? [];
  const countOf = (day: string) => entriesOf(day).length;
  const releases = (count: number) =>
    count === 0
      ? null
      : count === 1
        ? labels.oneRelease
        : labels.manyReleases.replace("{count}", String(count));
  const dayLabel = (day: string) =>
    [
      day === today ? labels.today : null,
      LONG_DATE.format(new Date(day)),
      releases(countOf(day)),
    ]
      .filter(Boolean)
      .join(", ");

  const entries = entriesOf(selected);

  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start md:gap-6">
      <div className="md:hidden">
        <WeekStrip
          selected={selected}
          today={today}
          onSelect={setSelected}
          countOf={countOf}
          dayLabel={dayLabel}
          labels={{ previous: labels.previousWeek, next: labels.nextWeek }}
        />
      </div>
      <div
        className={cn(
          cardVariants({ padding: "sm" }),
          "w-md shrink-0 max-md:hidden",
        )}
      >
        <CountContext value={countOf}>
          <Calendar
            // O mês ocupa o cartão, com os dias repartindo a largura.
            className="w-full"
            classNames={{
              root: "w-full",
              month_grid: "w-full",
              weekday:
                "h-control flex-1 text-xs font-normal text-muted-foreground",
              day: "relative flex size-control flex-1 justify-center p-0 text-center text-sm pointer-coarse:size-control-lg",
            }}
            mode="single"
            required
            captionLayout="label"
            selected={toLocal(selected)}
            onSelect={(date) => setSelected(fromLocal(date))}
            month={toLocal(selected)}
            onMonthChange={(date) => {
              const next = fromLocal(date).slice(0, 7);
              setSelected(next === today.slice(0, 7) ? today : `${next}-01`);
            }}
            startMonth={toLocal(today)}
            today={toLocal(today)}
            disabled={{ before: toLocal(today) }}
            labels={{ labelDayButton: (date) => dayLabel(fromLocal(date)) }}
            components={{ DayButton: CountedDayButton }}
          />
        </CountContext>
      </div>
      <section className="flex min-w-0 flex-1 flex-col gap-3">
        <h2
          aria-live="polite"
          className="text-lg font-semibold first-letter:uppercase"
        >
          {LONG_DATE.format(new Date(selected))}
        </h2>
        {failed.length > 0 ? (
          <div className="flex flex-col items-center gap-2">
            <p role="alert" className="text-sm text-destructive">
              {labels.failed}
            </p>
            <Button type="button" variant="outline" size="sm" onClick={retry}>
              {labels.retry}
            </Button>
          </div>
        ) : null}
        {months[month] === undefined ? (
          <Spinner className="mx-auto size-6" />
        ) : months[month] === null ? null : entries.length === 0 ? (
          <p className="text-sm text-muted-foreground">{labels.emptyDay}</p>
        ) : (
          <PosterRowGroup>
            {entries.map((entry) => (
              <li key={`${entry.titleId}${entry.episodeId ?? ""}`}>
                <UpcomingCard entry={entry} />
              </li>
            ))}
          </PosterRowGroup>
        )}
      </section>
    </div>
  );
}
