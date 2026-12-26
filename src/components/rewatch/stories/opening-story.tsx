import type { RewatchText } from "../format";
import { RewatchDisplay } from "../rewatch-display";
import { StoryPart } from "./story-part";
import { StoryText } from "./story-text";

export function OpeningStory({
  text: { t },
  year,
  name,
}: {
  text: RewatchText;
  year: number;
  // Primeiro nome, quando a pessoa tem um.
  name: string | null;
}) {
  return (
    <StoryPart>
      <StoryText className="gap-4">
        <RewatchDisplay size="xl">{t("stories.opening.title")}</RewatchDisplay>
        <p className="text-rewatch-body">
          {name
            ? t("stories.opening.noteName", { name, year })
            : t("stories.opening.note", { year })}
        </p>
      </StoryText>
    </StoryPart>
  );
}
