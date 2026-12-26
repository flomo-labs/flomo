import type { YearRecap } from "@/domain/recap/get-year-recap";
import type { RewatchText } from "../format";
import { RewatchDisplay } from "../rewatch-display";
import { StoryPart } from "./story-part";
import { StoryText } from "./story-text";

export function GenresStory({
  text: { t },
  genres,
}: {
  text: RewatchText;
  genres: NonNullable<YearRecap["genres"]>;
}) {
  const [first, ...others] = genres.all.slice(0, 3);
  return (
    <StoryPart>
      <StoryText>
        <p className="text-rewatch-body">{t("stories.genres.intro")}</p>
        <RewatchDisplay size="giant">{first.name}</RewatchDisplay>
        <p className="text-rewatch-name">
          {t("titles", { count: first.titles })}
        </p>
        <div className="mt-2 flex gap-4">
          {others.map((genre) => (
            <div key={genre.id} className="@container min-w-0 flex-1">
              <RewatchDisplay size="xs">{genre.name}</RewatchDisplay>
              <p className="mt-1 text-rewatch-note">
                {t("titles", { count: genre.titles })}
              </p>
            </div>
          ))}
        </div>
      </StoryText>
    </StoryPart>
  );
}
