import type { YearRecap } from "@/domain/recap/get-year-recap";
import { shortTime, type RewatchText } from "../format";
import { bold } from "./bold";
import { RewatchDisplay } from "../rewatch-display";
import { StoryPart } from "./story-part";
import { StoryText } from "./story-text";

export function HoursStory({
  text: { t, nf },
  year,
  watchTime,
}: {
  text: RewatchText;
  year: number;
  watchTime: NonNullable<YearRecap["watchTime"]>;
}) {
  const { value, unit } = shortTime(watchTime.minutes);
  const days = Math.floor(watchTime.minutes / 1440);
  const counts = (["episodes", "movies"] as const).filter(
    (kind) => watchTime[kind] > 0,
  );
  return (
    <StoryPart>
      <StoryText className="gap-1">
        <p className="text-rewatch-body text-rewatch-soft">
          {t("stories.hours.intro", { year })}
        </p>
        <RewatchDisplay size="mega" accent>
          {nf.format(value)}
        </RewatchDisplay>
        <RewatchDisplay size="sm">
          {t(`stories.hours.${unit === "h" ? "hours" : "minutes"}`, {
            count: value,
          })}
        </RewatchDisplay>
        {days > 1 ? (
          <p className="mt-2 text-rewatch-body">
            {t.rich("stories.hours.days", { b: bold, count: days })}
          </p>
        ) : null}
        <dl className="mt-5 flex gap-8">
          {counts.map((kind) => (
            <div key={kind} className="flex flex-col-reverse gap-1">
              <dt className="text-rewatch-note text-rewatch-soft">
                {t(`stories.hours.${kind}`, { count: watchTime[kind] })}
              </dt>
              <dd>
                <RewatchDisplay as="span" size="md">
                  {nf.format(watchTime[kind])}
                </RewatchDisplay>
              </dd>
            </div>
          ))}
        </dl>
      </StoryText>
    </StoryPart>
  );
}
