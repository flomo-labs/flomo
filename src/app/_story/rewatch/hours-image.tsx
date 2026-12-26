import { shortTime, type RewatchText } from "@/components/rewatch/format";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import { DisplayText } from "./display-text";
import { RichText } from "./rich-text";
import { ImageColumn } from "./image-column";
import { px } from "./scale";
import type { ImageTone } from "./tones";

export function HoursImage({
  text: { t, nf },
  tone,
  year,
  watchTime,
}: {
  text: RewatchText;
  tone: ImageTone;
  year: number;
  watchTime: NonNullable<YearRecap["watchTime"]>;
}) {
  const { value, unit } = shortTime(watchTime.minutes);
  const days = Math.floor(watchTime.minutes / 1440);
  const counts = (["episodes", "movies"] as const).filter(
    (kind) => watchTime[kind] > 0,
  );
  return (
    <ImageColumn>
      <span style={{ fontSize: px(15), color: tone.soft }}>
        {t("stories.hours.intro", { year })}
      </span>
      <DisplayText size={110} color={tone.accent}>
        {nf.format(value)}
      </DisplayText>
      <DisplayText size={24}>
        {t(`stories.hours.${unit === "h" ? "hours" : "minutes"}`, {
          count: value,
        })}
      </DisplayText>
      {days > 1 ? (
        <RichText size={15}>
          {t.markup("stories.hours.days", {
            b: (chunks) => `**${chunks}**`,
            count: days,
          })}
        </RichText>
      ) : null}
      <div style={{ display: "flex", gap: px(12), marginTop: px(12) }}>
        {counts.map((kind) => (
          <div
            key={kind}
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              padding: px(12),
              borderRadius: px(16),
              background: tone.panel,
            }}
          >
            <DisplayText size={24} width={px(120)}>
              {nf.format(watchTime[kind])}
            </DisplayText>
            <span style={{ fontSize: px(12), color: tone.soft }}>
              {t(`stories.hours.${kind}`, { count: watchTime[kind] })}
            </span>
          </div>
        ))}
      </div>
    </ImageColumn>
  );
}
