import type { YearRecap } from "@/domain/recap/get-year-recap";
import { languageList, type RewatchText } from "../format";
import { RewatchDisplay } from "../rewatch-display";
import { bold } from "./bold";
import { StoryPart } from "./story-part";
import { StoryText } from "./story-text";

const LANGUAGES = 6;

// A página inteira fica na saída do túnel e cresce junto com ela.
export function EraStory({
  text: { t },
  era,
  languages,
}: {
  text: RewatchText;
  era: NonNullable<YearRecap["era"]>;
  languages: YearRecap["languages"];
}) {
  return (
    <div data-floor="" className="rewatch-box">
      <StoryPart>
        <StoryText>
          <p className="text-rewatch-body">{t("stories.era.intro")}</p>
          <RewatchDisplay size="giant">
            {t("stories.era.title", { decade: String(era.decade) })}
          </RewatchDisplay>
          <p className="text-rewatch-body">{t("stories.era.note")}</p>
          <div className="mt-3 flex flex-col gap-1">
            <p className="text-rewatch-note">{t("stories.era.oldest")}</p>
            <p className="line-clamp-2 text-rewatch-name break-words">
              {t("stories.era.oldestTitle", {
                title: era.oldest.name,
                year: String(era.oldest.year),
              })}
            </p>
          </div>
          {languages ? (
            <p className="mt-1 text-rewatch-note">
              {t.rich("stories.era.languages", {
                b: bold,
                count: languages.length,
                list: languageList(
                  languages.slice(0, LANGUAGES).map((l) => l.code),
                ),
              })}
            </p>
          ) : null}
        </StoryText>
      </StoryPart>
    </div>
  );
}
