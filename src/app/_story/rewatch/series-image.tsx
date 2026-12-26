import type { RewatchText } from "@/components/rewatch/format";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import { rankedTitles } from "@/components/rewatch/stories/select-stories";
import { DisplayText } from "./display-text";
import { ImagePoster } from "./image-poster";
import { Line } from "./line";
import { RichText } from "./rich-text";
import { ImageColumn } from "./image-column";
import { px } from "./scale";
import type { ImageTone } from "./tones";

export function SeriesImage({
  text: { t, time },
  tone,
  recap,
  posters,
}: {
  text: RewatchText;
  tone: ImageTone;
  recap: YearRecap;
  // Na ordem de `rankedTitles`.
  posters: (string | null)[];
}) {
  const isSeries = recap.topSeries !== null;
  const finished = isSeries ? (recap.finishedSeries?.length ?? 0) : 0;
  return (
    <ImageColumn>
      <DisplayText size={26}>
        {t(isSeries ? "stories.series.title" : "stories.movies.title")}
      </DisplayText>
      {rankedTitles(recap).map((title, i) => (
        <div
          key={title.titleId}
          style={{ display: "flex", alignItems: "center", gap: px(12) }}
        >
          <div style={{ display: "flex", width: px(22) }}>
            <DisplayText size={20} color={tone.soft}>
              {String(i + 1)}
            </DisplayText>
          </div>
          <ImagePoster src={posters[i] ?? null} width={40} />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: px(220),
            }}
          >
            <Line size={15} weight={700}>
              {title.name}
            </Line>
            <Line size={12} color={tone.soft}>
              {isSeries
                ? t("stories.series.detail", {
                    time: time(title.minutes),
                    episodes: t("episodes", { count: title.views }),
                  })
                : t("times", { count: title.views })}
            </Line>
          </div>
        </div>
      ))}
      {finished > 0 ? (
        <RichText size={15}>
          {t.markup("stories.series.finished", {
            b: (chunks) => `**${chunks}**`,
            count: finished,
          })}
        </RichText>
      ) : null}
    </ImageColumn>
  );
}
