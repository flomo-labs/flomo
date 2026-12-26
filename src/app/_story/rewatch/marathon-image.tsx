import {
  capitalize,
  dayLabel,
  type RewatchText,
} from "@/components/rewatch/format";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import { DisplayText } from "./display-text";
import { ImagePoster } from "./image-poster";
import { Line } from "./line";
import { ImageColumn } from "./image-column";
import { px } from "./scale";
import type { ImageTone } from "./tones";

export function MarathonImage({
  text: { t, nf, fullTime },
  tone,
  marathon,
  poster,
}: {
  text: RewatchText;
  tone: ImageTone;
  marathon: NonNullable<YearRecap["marathon"]>;
  poster: string | null;
}) {
  const { views, movies, title } = marathon;
  const kind =
    movies === 0 ? "episodes" : movies === views ? "movies" : "mixed";
  return (
    <ImageColumn>
      <span style={{ fontSize: px(15) }}>
        {t("stories.marathon.intro", {
          day: capitalize(dayLabel(marathon.day)),
        })}
      </span>
      <DisplayText size={130}>{nf.format(views)}</DisplayText>
      <DisplayText size={22}>{t(`stories.marathon.${kind}`)}</DisplayText>
      <div style={{ display: "flex", gap: px(12), marginTop: px(12) }}>
        <ImagePoster src={poster} width={72} />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            width: px(220),
            gap: px(4),
          }}
        >
          <Line size={16} weight={700} lines={2}>
            {title.name}
          </Line>
          <Line size={13} color={tone.soft}>
            {t("stories.marathon.time", { time: fullTime(marathon.minutes) })}
          </Line>
        </div>
      </div>
    </ImageColumn>
  );
}
