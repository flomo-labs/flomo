import type { YearRecap } from "@/domain/recap/get-year-recap";
import { Poster } from "@/components/catalog/poster";
import type { RewatchText } from "../format";
import { RewatchDisplay } from "../rewatch-display";
import { isTopRating } from "./select-stories";
import { StoryPart } from "./story-part";
import { StoryText } from "./story-text";

const SHOWN = 3;

// A fileira de estrelas entre o título e os pôsteres é da cena.
export function FavoritesStory({
  text: { t },
  favorites,
  rewatched,
}: {
  text: RewatchText;
  favorites: NonNullable<YearRecap["favorites"]>;
  rewatched: YearRecap["rewatched"];
}) {
  return (
    <StoryPart>
      <StoryText>
        <RewatchDisplay size="xl" accent>
          {t(
            isTopRating(favorites[0].halfStars)
              ? "stories.favorites.top"
              : "stories.favorites.title",
          )}
        </RewatchDisplay>
      </StoryText>
      <div className="absolute inset-x-6 top-59 flex flex-col gap-3">
        <p className="text-rewatch-note text-rewatch-soft">
          {t("stories.favorites.note")}
        </p>
        <ul className="flex gap-2.25">
          {favorites.slice(0, SHOWN).map((title) => (
            <li
              key={title.titleId}
              className="flex w-24.5 min-w-0 flex-col gap-2"
            >
              <Poster path={title.posterPath} size="w342" alt="" />
              <span className="truncate text-rewatch-note font-semibold">
                {title.name}
              </span>
            </li>
          ))}
        </ul>
        {rewatched ? (
          <div className="border-t border-current/20 pt-3">
            <p className="text-rewatch-note text-rewatch-soft">
              {t("stories.favorites.again")}
            </p>
            <p className="truncate text-rewatch-body font-bold">
              {t("stories.favorites.againTitle", {
                title: rewatched.name,
                times: t("times", { count: rewatched.times }),
              })}
            </p>
          </div>
        ) : null}
      </div>
    </StoryPart>
  );
}
