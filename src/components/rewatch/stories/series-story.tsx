import type { YearRecap } from "@/domain/recap/get-year-recap";
import type { RewatchText } from "../format";
import { RewatchDisplay } from "../rewatch-display";
import { bold } from "./bold";
import { rankedTitles } from "./select-stories";
import { StoryPart } from "./story-part";
import { StoryText } from "./story-text";

// Os pôsteres são da cena (`stage/scenes/series.ts`): cada linha tem 72 dos 640
// pontos do quadro.
export function SeriesStory({
  text: { t, time },
  recap,
}: {
  text: RewatchText;
  recap: YearRecap;
}) {
  const isSeries = recap.topSeries !== null;
  const finished = isSeries ? (recap.finishedSeries?.length ?? 0) : 0;
  return (
    <StoryPart>
      <StoryText>
        <RewatchDisplay size="sm">
          {t(isSeries ? "stories.series.title" : "stories.movies.title")}
        </RewatchDisplay>
      </StoryText>
      <ol className="absolute inset-x-6 top-35">
        {rankedTitles(recap).map((title, i) => (
          <li key={title.titleId} className="flex h-18 items-center">
            <RewatchDisplay as="span" size="xs">
              {String(i + 1)}
            </RewatchDisplay>
            <div className="absolute right-0 left-23 flex flex-col">
              <span className="truncate text-rewatch-name">{title.name}</span>
              <span className="text-rewatch-note text-rewatch-soft">
                {isSeries
                  ? t("stories.series.detail", {
                      time: time(title.minutes),
                      episodes: t("episodes", { count: title.views }),
                    })
                  : t("times", { count: title.views })}
              </span>
            </div>
          </li>
        ))}
      </ol>
      {finished > 0 ? (
        <p className="absolute inset-x-6 top-127.5 text-rewatch-body">
          {t.rich("stories.series.finished", { b: bold, count: finished })}
        </p>
      ) : null}
    </StoryPart>
  );
}
