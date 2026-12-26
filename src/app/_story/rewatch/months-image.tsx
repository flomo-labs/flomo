import {
  capitalize,
  monthName,
  weekdayName,
  type RewatchText,
} from "@/components/rewatch/format";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import { DisplayText } from "./display-text";
import { ImageColumn } from "./image-column";
import { px } from "./scale";
import type { ImageTone } from "./tones";

const CHART = 170;

export function MonthsImage({
  text: { t, time },
  tone,
  months,
  streak,
  weekday,
}: {
  text: RewatchText;
  tone: ImageTone;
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
    <ImageColumn>
      <DisplayText size={30}>
        {t("stories.months.title", {
          month: capitalize(monthName(months.best)),
        })}
      </DisplayText>
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          marginTop: px(16),
        }}
      >
        {months.list.map((m) => (
          <div
            key={m.month}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: px(6),
              width: px(19),
            }}
          >
            <div
              style={{
                display: "flex",
                width: px(19),
                height: px(
                  Math.max(4, (CHART * m.minutes) / Math.max(1, best.minutes)),
                ),
                borderRadius: px(6),
                background: m.month === months.best ? tone.accent : tone.bar,
              }}
            />
            <span style={{ fontSize: px(10), fontWeight: 700 }}>
              {monthName(m.month).charAt(0).toUpperCase()}
            </span>
          </div>
        ))}
      </div>
      <span style={{ fontSize: px(15), marginTop: px(12) }}>
        {active.length > 1
          ? t("stories.months.average", { time: time(average) })
          : t("stories.months.only")}
      </span>
      {facts.length > 0 ? (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: px(8),
            paddingTop: px(12),
            borderTop: `${px(2)}px solid ${tone.foreground}`,
          }}
        >
          {facts.map((fact) => (
            <div
              key={fact.label}
              style={{ display: "flex", flexDirection: "column", gap: px(4) }}
            >
              <span style={{ fontSize: px(12) }}>{fact.label}</span>
              <DisplayText size={20} width={px(150)}>
                {fact.value}
              </DisplayText>
            </div>
          ))}
        </div>
      ) : null}
    </ImageColumn>
  );
}
