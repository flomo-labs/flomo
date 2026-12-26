import type { YearRecap } from "@/domain/recap/get-year-recap";
import { Poster } from "@/components/catalog/poster";
import { dayLabel, type RewatchText } from "../format";
import { RewatchDisplay } from "../rewatch-display";
import { StoryPart } from "./story-part";
import { StoryText } from "./story-text";

export function BookendsStory({
  text: { t },
  bookends,
}: {
  text: RewatchText;
  bookends: NonNullable<YearRecap["bookends"]>;
}) {
  const wholeYear =
    bookends.first.day.slice(5, 7) === "01" &&
    bookends.last.day.slice(5, 7) === "12";
  return (
    <StoryPart>
      <StoryText>
        <RewatchDisplay size="lg">
          {t(
            wholeYear
              ? "stories.bookends.title"
              : "stories.bookends.titleShort",
          )}
        </RewatchDisplay>
      </StoryText>
      <div className="absolute inset-x-6 top-46 flex flex-col gap-5">
        {(["first", "last"] as const).map((end) => (
          <div key={end} className="flex items-center gap-4">
            <Poster
              path={bookends[end].posterPath}
              size="w342"
              alt=""
              className="w-26 shrink-0"
            />
            <div className="@container flex min-w-0 flex-1 flex-col gap-2">
              <p className="text-rewatch-note text-rewatch-soft">
                {t(`stories.bookends.${end}`)}
              </p>
              <RewatchDisplay size="xs">
                {dayLabel(bookends[end].day)}
              </RewatchDisplay>
              <p className="line-clamp-2 text-rewatch-body break-words">
                {bookends[end].name}
              </p>
            </div>
          </div>
        ))}
      </div>
    </StoryPart>
  );
}
