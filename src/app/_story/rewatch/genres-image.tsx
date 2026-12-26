import type { RewatchText } from "@/components/rewatch/format";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import { DisplayText } from "./display-text";
import { ImageColumn } from "./image-column";
import { px } from "./scale";
import type { ImageTone } from "./tones";

export function GenresImage({
  text: { t },
  tone,
  genres,
}: {
  text: RewatchText;
  tone: ImageTone;
  genres: NonNullable<YearRecap["genres"]>;
}) {
  const list = genres.all.slice(0, 3);
  return (
    <ImageColumn>
      <span style={{ fontSize: px(15) }}>{t("stories.genres.intro")}</span>
      {list.map((genre, i) => (
        <div
          key={genre.id}
          style={{ display: "flex", flexDirection: "column", gap: px(6) }}
        >
          <DisplayText size={[40, 30, 24][i]}>{genre.name}</DisplayText>
          <div
            style={{
              display: "flex",
              width: `${Math.round((100 * genre.titles) / list[0].titles)}%`,
              height: px(7),
              borderRadius: px(4),
              background: tone.foreground,
            }}
          />
          <span style={{ fontSize: px(12) }}>
            {t("titles", { count: genre.titles })}
          </span>
        </div>
      ))}
    </ImageColumn>
  );
}
