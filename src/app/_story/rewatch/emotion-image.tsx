import type { Reaction } from "@/contracts/reaction";
import type { RewatchText } from "@/components/rewatch/format";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import { DisplayText } from "./display-text";
import { ImagePoster } from "./image-poster";
import { Line } from "./line";
import { RichText } from "./rich-text";
import { ImageColumn } from "./image-column";
import { px } from "./scale";
import type { ImageTone } from "./tones";

export function EmotionImage({
  text: { t, nf },
  tone,
  year,
  reaction,
  names,
  poster,
}: {
  text: RewatchText;
  tone: ImageTone;
  year: number;
  reaction: NonNullable<YearRecap["reaction"]>;
  names: Record<Reaction, string>;
  poster: string | null;
}) {
  const { feeling, title, others } = reaction;
  return (
    <ImageColumn>
      <span style={{ fontSize: px(15) }}>
        {t(feeling ? "stories.emotion.intro" : "stories.emotion.neutralIntro", {
          year,
        })}
      </span>
      <DisplayText size={46}>{names[reaction.reaction]}</DisplayText>
      <RichText size={15}>
        {t.markup("stories.emotion.times", {
          b: (chunks) => `**${chunks}**`,
          count: reaction.total,
        })}
      </RichText>
      {title ? (
        <div style={{ display: "flex", gap: px(12), marginTop: px(8) }}>
          <ImagePoster src={poster} width={98} />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              width: px(200),
              gap: px(4),
            }}
          >
            <Line size={12} color={tone.soft}>
              {t("stories.emotion.cause")}
            </Line>
            <Line size={17} weight={700} lines={3}>
              {title.name}
            </Line>
            <Line size={13}>{t("times", { count: title.total })}</Line>
          </div>
        </div>
      ) : null}
      {others.length > 0 ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: px(8) }}>
          {others.map((other) => (
            <span
              key={other.reaction}
              style={{
                padding: `${px(6)}px ${px(12)}px`,
                borderRadius: px(999),
                background: tone.panel,
                fontSize: px(12),
                fontWeight: 600,
              }}
            >
              {`${names[other.reaction]} · ${nf.format(other.total)}`}
            </span>
          ))}
        </div>
      ) : null}
    </ImageColumn>
  );
}
