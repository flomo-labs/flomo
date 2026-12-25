import type { YearRecap } from "@/domain/recap/get-year-recap";
import { cn } from "@/lib/utils";
import {
  capitalize,
  monthName,
  weekdayName,
  type RewatchText,
} from "../format";
import { RewatchDisplay } from "../rewatch-display";
import { StoryPart } from "./story-part";

// As barras são da cena (`stage/scenes/months.ts`): a primeira começa em 24 e
// cada mês ocupa 26 dos 360 pontos do quadro.
export function MonthsStory({
  text: { t, time },
  months,
  streak,
  weekday,
}: {
  text: RewatchText;
  months: NonNullable<YearRecap["months"]>;
  streak: YearRecap["streak"];
  weekday: YearRecap["weekday"];
}) {
  const best = months.list[months.best - 1];
  const active = months.list.filter((m) => m.minutes > 0);
  const average =
    active.reduce((total, m) => total + m.minutes, 0) / active.length;
  const facts = [
    weekday && {
      label: t("stories.months.weekday"),
      value: capitalize(weekdayName(weekday.weekday)),
    },
    streak && {
      label: t("stories.months.streak"),
      value: t("days", { count: streak.days }),
    },
  ].filter((fact) => !!fact);
  return (
    <div data-floor="" className="rewatch-box">
      <StoryPart>
        <div className="@container absolute inset-x-6 top-26">
          <RewatchDisplay size="lg">
            {t("stories.months.title", {
              month: capitalize(monthName(months.best)),
            })}
          </RewatchDisplay>
        </div>
      </StoryPart>
      <StoryPart>
        <p
          className="absolute top-50 w-13 -translate-x-1/2 text-center text-rewatch-note font-extrabold"
          style={{
            left: `calc(var(--spacing) * ${(37 + 26 * (months.best - 1)) / 4})`,
          }}
        >
          {time(best.minutes)}
        </p>
        <div aria-hidden className="absolute top-101.5 left-6 flex">
          {months.list.map(({ month }) => (
            <span
              key={month}
              className={cn(
                "w-6.5 text-center text-rewatch-note",
                month === months.best && "font-extrabold",
              )}
            >
              {monthName(month).charAt(0).toUpperCase()}
            </span>
          ))}
        </div>
        <div className="absolute inset-x-6 top-109 flex flex-col gap-3">
          <p className="text-rewatch-body">
            {active.length > 1
              ? t("stories.months.average", { time: time(average) })
              : t("stories.months.only")}
          </p>
          {facts.length > 0 ? (
            <dl className="flex justify-between gap-4 border-t-2 border-current pt-3">
              {facts.map((fact) => (
                <div key={fact.label} className="@container flex-1">
                  <dt className="text-rewatch-note">{fact.label}</dt>
                  <dd>
                    <RewatchDisplay as="span" size="xs">
                      {fact.value}
                    </RewatchDisplay>
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
      </StoryPart>
    </div>
  );
}
