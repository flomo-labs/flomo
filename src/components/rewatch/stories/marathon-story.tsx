import type { YearRecap } from "@/domain/recap/get-year-recap";
import { Poster } from "@/components/catalog/poster";
import { capitalize, dayLabel, type RewatchText } from "../format";
import { RewatchDisplay } from "../rewatch-display";
import { StoryPart } from "./story-part";
import { StoryText } from "./story-text";

export function MarathonStory({
  text: { t, nf, fullTime },
  marathon,
}: {
  text: RewatchText;
  marathon: NonNullable<YearRecap["marathon"]>;
}) {
  const { views, movies, title } = marathon;
  const kind =
    movies === 0 ? "episodes" : movies === views ? "movies" : "mixed";
  return (
    <StoryPart>
      <StoryText>
        <p className="text-rewatch-body text-rewatch-soft">
          {t("stories.marathon.intro", {
            day: capitalize(dayLabel(marathon.day)),
          })}
        </p>
        <RewatchDisplay size="mega">{nf.format(views)}</RewatchDisplay>
        <RewatchDisplay size="xs">
          {t(`stories.marathon.${kind}`)}
        </RewatchDisplay>
        <div className="mt-3 flex items-start gap-4">
          <Poster
            path={title.posterPath}
            size="w185"
            alt=""
            className="w-16 shrink-0"
          />
          <div className="flex min-w-0 flex-col gap-1 pt-2">
            <p className="line-clamp-2 text-rewatch-name break-words">
              {title.name}
            </p>
            <p className="text-rewatch-note text-rewatch-soft">
              {t("stories.marathon.time", { time: fullTime(marathon.minutes) })}
            </p>
          </div>
        </div>
      </StoryText>
    </StoryPart>
  );
}
