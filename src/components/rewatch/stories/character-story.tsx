import type { YearRecap } from "@/domain/recap/get-year-recap";
import { Poster } from "@/components/catalog/poster";
import { profileInitials } from "@/app/_profile/initials";
import type { RewatchText } from "../format";
import { RewatchDisplay } from "../rewatch-display";
import { StoryPart } from "./story-part";
import { StoryText } from "./story-text";

export function CharacterStory({
  text: { t },
  year,
  character,
  photo,
}: {
  text: RewatchText;
  year: number;
  character: NonNullable<YearRecap["character"]>;
  photo: string | null;
}) {
  const name = character.character ?? character.personName;
  return (
    <StoryPart>
      <StoryText>
        <p className="text-rewatch-body">
          {t("stories.character.intro", { year })}
        </p>
      </StoryText>
      {/* A íris da cena abre no centro do retrato. */}
      <div className="absolute top-34 left-20 flex size-50 items-center justify-center overflow-hidden rounded-full bg-primary text-primary-foreground">
        {photo ? (
          <Poster path={photo} size="w342" alt="" className="w-full" />
        ) : (
          <RewatchDisplay as="span" size="giant">
            {profileInitials(name, name)}
          </RewatchDisplay>
        )}
      </div>
      <div className="@container absolute inset-x-6 top-92 flex flex-col gap-2">
        <RewatchDisplay size="lg">{name}</RewatchDisplay>
        <p className="line-clamp-2 text-rewatch-name break-words">
          {character.title.name}
        </p>
        <p className="text-rewatch-body">
          {t("stories.character.votes", { count: character.votes })}
        </p>
      </div>
    </StoryPart>
  );
}
