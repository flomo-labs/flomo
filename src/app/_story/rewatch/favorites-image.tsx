import type { RewatchText } from "@/components/rewatch/format";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import { isTopRating } from "@/components/rewatch/stories/select-stories";
import { StoryStars } from "../story-stars";
import { DisplayText } from "./display-text";
import { ImagePoster } from "./image-poster";
import { Line } from "./line";
import { ImageColumn } from "./image-column";
import { px } from "./scale";
import type { ImageTone } from "./tones";

export function FavoritesImage({
  text: { t },
  tone,
  favorites,
  rewatched,
  posters,
  showRating,
}: {
  text: RewatchText;
  tone: ImageTone;
  favorites: NonNullable<YearRecap["favorites"]>;
  rewatched: YearRecap["rewatched"];
  posters: (string | null)[];
  showRating: boolean;
}) {
  return (
    <ImageColumn>
      <DisplayText size={34} color={tone.accent}>
        {t(
          // Sem as notas, o título não conta quantas estrelas foram.
          showRating && isTopRating(favorites[0].halfStars)
            ? "stories.favorites.top"
            : "stories.favorites.title",
        )}
      </DisplayText>
      {showRating ? (
        <span style={{ fontSize: px(14), color: tone.soft }}>
          {t("stories.favorites.note")}
        </span>
      ) : null}
      <div style={{ display: "flex", gap: px(9), marginTop: px(8) }}>
        {favorites.slice(0, 3).map((title, i) => (
          <div
            key={title.titleId}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              width: px(98),
              gap: px(6),
            }}
          >
            <ImagePoster src={posters[i] ?? null} width={98} />
            <Line size={12} weight={600}>
              {title.name}
            </Line>
            {showRating ? (
              <StoryStars
                halfStars={Math.round(title.halfStars)}
                size={px(16)}
                gap={px(2)}
                color={tone.accent}
                emptyColor={tone.accent}
              />
            ) : null}
          </div>
        ))}
      </div>
      {rewatched ? (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: px(8),
            padding: px(14),
            borderRadius: px(16),
            background: tone.panel,
          }}
        >
          <Line size={12} color={tone.soft}>
            {t("stories.favorites.again")}
          </Line>
          <Line size={15} weight={700}>
            {t("stories.favorites.againTitle", {
              title: rewatched.name,
              times: t("times", { count: rewatched.times }),
            })}
          </Line>
        </div>
      ) : null}
    </ImageColumn>
  );
}
