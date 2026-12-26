import type { Reaction } from "@/contracts/reaction";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import type { RewatchText } from "../format";
import { RewatchDisplay } from "../rewatch-display";
import { bold } from "./bold";
import { StoryPart } from "./story-part";
import { StoryText } from "./story-text";

// O pôster é da cena e descansa no meio do quadro, à esquerda do texto.
export function EmotionStory({
  text: { t, nf },
  year,
  reaction,
  names,
}: {
  text: RewatchText;
  year: number;
  reaction: NonNullable<YearRecap["reaction"]>;
  names: Record<Reaction, string>;
}) {
  const { feeling, title, others } = reaction;
  return (
    <StoryPart>
      <StoryText>
        <p className="text-rewatch-body">
          {t(
            feeling ? "stories.emotion.intro" : "stories.emotion.neutralIntro",
            {
              year,
            },
          )}
        </p>
        <RewatchDisplay size="giant">{names[reaction.reaction]}</RewatchDisplay>
        <p className="text-rewatch-body">
          {t.rich("stories.emotion.times", { b: bold, count: reaction.total })}
        </p>
      </StoryText>
      {title ? (
        <div className="@container absolute top-67.5 right-6 left-50.5 flex flex-col gap-2">
          <p className="text-rewatch-note text-rewatch-soft">
            {t("stories.emotion.cause")}
          </p>
          <p className="line-clamp-4 text-rewatch-name break-words">
            {title.name}
          </p>
          <p className="text-rewatch-body">
            {t("times", { count: title.total })}
          </p>
        </div>
      ) : null}
      {others.length > 0 ? (
        <div className="absolute inset-x-6 top-118.5 flex flex-col gap-1">
          <p className="text-rewatch-note text-rewatch-soft">
            {t(
              feeling
                ? "stories.emotion.others"
                : "stories.emotion.neutralOthers",
            )}
          </p>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-rewatch-body">
            {others.map((other) => (
              <li key={other.reaction}>
                {names[other.reaction]} <b>{nf.format(other.total)}</b>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </StoryPart>
  );
}
