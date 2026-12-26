import { languageList, type RewatchText } from "@/components/rewatch/format";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import { DisplayText } from "./display-text";
import { Line } from "./line";
import { RichText } from "./rich-text";
import { ImageColumn } from "./image-column";
import { px } from "./scale";
import type { ImageTone } from "./tones";

export function EraImage({
  text: { t },
  tone,
  era,
  languages,
}: {
  text: RewatchText;
  tone: ImageTone;
  era: NonNullable<YearRecap["era"]>;
  languages: YearRecap["languages"];
}) {
  return (
    <ImageColumn>
      <span style={{ fontSize: px(15) }}>{t("stories.era.intro")}</span>
      <DisplayText size={52}>
        {t("stories.era.title", { decade: String(era.decade) })}
      </DisplayText>
      <span style={{ fontSize: px(15) }}>{t("stories.era.note")}</span>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          marginTop: px(12),
          padding: px(14),
          borderRadius: px(16),
          background: tone.panel,
          color: "#fafafa",
        }}
      >
        <Line size={12} color="#fcb955">
          {t("stories.era.oldest")}
        </Line>
        <Line size={18} weight={700} lines={2}>
          {t("stories.era.oldestTitle", {
            title: era.oldest.name,
            year: String(era.oldest.year),
          })}
        </Line>
      </div>
      {languages ? (
        <RichText size={13}>
          {t.markup("stories.era.languages", {
            b: (chunks) => `**${chunks}**`,
            count: languages.length,
            list: languageList(languages.slice(0, 6).map((l) => l.code)),
          })}
        </RichText>
      ) : null}
    </ImageColumn>
  );
}
