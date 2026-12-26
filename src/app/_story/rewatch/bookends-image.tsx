import { dayLabel, type RewatchText } from "@/components/rewatch/format";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import { DisplayText } from "./display-text";
import { ImagePoster } from "./image-poster";
import { Line } from "./line";
import { ImageColumn } from "./image-column";
import { px } from "./scale";
import type { ImageTone } from "./tones";

export function BookendsImage({
  text: { t },
  tone,
  bookends,
  posters,
}: {
  text: RewatchText;
  tone: ImageTone;
  bookends: NonNullable<YearRecap["bookends"]>;
  // O primeiro e o último.
  posters: (string | null)[];
}) {
  const wholeYear =
    bookends.first.day.slice(5, 7) === "01" &&
    bookends.last.day.slice(5, 7) === "12";
  return (
    <ImageColumn>
      <DisplayText size={28}>
        {t(
          wholeYear ? "stories.bookends.title" : "stories.bookends.titleShort",
        )}
      </DisplayText>
      {(["first", "last"] as const).map((end, i) => (
        <div
          key={end}
          style={{ display: "flex", gap: px(16), marginTop: px(12) }}
        >
          <ImagePoster src={posters[i] ?? null} width={104} />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              width: px(192),
              gap: px(6),
            }}
          >
            <Line size={12} color={tone.soft}>
              {t(`stories.bookends.${end}`)}
            </Line>
            <DisplayText size={18} width={px(192)}>
              {dayLabel(bookends[end].day)}
            </DisplayText>
            <Line size={14} weight={600} lines={2}>
              {bookends[end].name}
            </Line>
          </div>
        </div>
      ))}
    </ImageColumn>
  );
}
