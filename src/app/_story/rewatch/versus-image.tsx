import type { RewatchText } from "@/components/rewatch/format";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import { DisplayText } from "./display-text";
import { ImagePoster } from "./image-poster";
import { Line } from "./line";
import { ImageColumn } from "./image-column";
import { px } from "./scale";
import type { ImageTone } from "./tones";

export function VersusImage({
  text: { t, score },
  tone,
  versus,
  poster,
}: {
  text: RewatchText;
  tone: ImageTone;
  versus: NonNullable<YearRecap["versusPublic"]>;
  poster: string | null;
}) {
  const rows = [
    { key: "you", value: versus.mine, color: tone.accent },
    { key: "public", value: versus.public, color: tone.soft },
  ] as const;
  return (
    <ImageColumn>
      <DisplayText size={32}>{t("stories.versus.title")}</DisplayText>
      <Line size={14} color={tone.soft} lines={2}>
        {t("stories.versus.note")}
      </Line>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          margin: `${px(12)}px 0`,
          gap: px(8),
        }}
      >
        <ImagePoster src={poster} width={128} />
        <Line size={14} weight={700} lines={2}>
          {versus.name}
        </Line>
      </div>
      {rows.map((row) => (
        <div
          key={row.key}
          style={{ display: "flex", flexDirection: "column", gap: px(6) }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: px(13),
              fontWeight: 700,
              color: row.color,
            }}
          >
            <span>{t(`stories.versus.${row.key}`)}</span>
            <span>
              {t.markup("stories.versus.score", {
                b: (chunks) => chunks,
                score: score(row.value),
              })}
            </span>
          </div>
          <div
            style={{
              display: "flex",
              height: px(10),
              borderRadius: px(5),
              background: tone.bar,
            }}
          >
            <div
              style={{
                display: "flex",
                width: `${row.value * 10}%`,
                borderRadius: px(5),
                background: row.color,
              }}
            />
          </div>
        </div>
      ))}
    </ImageColumn>
  );
}
