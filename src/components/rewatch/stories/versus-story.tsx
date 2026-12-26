import type { YearRecap } from "@/domain/recap/get-year-recap";
import { Poster } from "@/components/catalog/poster";
import type { RewatchText } from "../format";
import { RewatchDisplay } from "../rewatch-display";
import { bold } from "./bold";
import { StoryPart } from "./story-part";
import { StoryText } from "./story-text";

// As duas barras são da cena (`stage/scenes/versus.ts`) e ficam logo abaixo de
// cada nota.
export function VersusStory({
  text: { t, score },
  versus,
}: {
  text: RewatchText;
  versus: NonNullable<YearRecap["versusPublic"]>;
}) {
  const rows = [
    { label: t("stories.versus.you"), value: versus.mine, top: "top-103.5" },
    {
      label: t("stories.versus.public"),
      value: versus.public,
      top: "top-116.5",
    },
  ];
  return (
    <>
      <StoryPart>
        <StoryText>
          <RewatchDisplay size="xl">{t("stories.versus.title")}</RewatchDisplay>
        </StoryText>
        <div className="absolute inset-x-6 top-50 flex gap-4">
          <Poster
            path={versus.posterPath}
            size="w342"
            alt=""
            className="w-31 shrink-0"
          />
          <div className="flex min-w-0 flex-col gap-2 pt-1">
            <p className="line-clamp-4 text-rewatch-name break-words">
              {versus.name}
            </p>
            <p className="text-rewatch-body text-rewatch-soft">
              {t("stories.versus.note")}
            </p>
          </div>
        </div>
      </StoryPart>
      <StoryPart>
        {rows.map((row) => (
          <p
            key={row.label}
            className={`absolute inset-x-6 flex justify-between text-rewatch-note ${row.top}`}
          >
            <span>{row.label}</span>
            <span>
              {t.rich("stories.versus.score", {
                b: bold,
                score: score(row.value),
              })}
            </span>
          </p>
        ))}
      </StoryPart>
    </>
  );
}
