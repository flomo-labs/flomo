import { profileInitials } from "@/app/_profile/initials";
import type { RewatchText } from "@/components/rewatch/format";
import type { YearRecap } from "@/domain/recap/get-year-recap";
import { StoryImg } from "../story-img";
import { DisplayText } from "./display-text";
import { Line } from "./line";
import { ImageColumn } from "./image-column";
import { px } from "./scale";
import type { ImageTone } from "./tones";

export const PORTRAIT = px(196);

export function CharacterImage({
  text: { t },
  tone,
  year,
  character,
  photo,
}: {
  text: RewatchText;
  tone: ImageTone;
  year: number;
  character: NonNullable<YearRecap["character"]>;
  // Recorte quadrado.
  photo: string | null;
}) {
  const name = character.character ?? character.personName;
  return (
    <ImageColumn>
      <span style={{ fontSize: px(15) }}>
        {t("stories.character.intro", { year })}
      </span>
      <div
        style={{
          display: "flex",
          alignSelf: "center",
          alignItems: "center",
          justifyContent: "center",
          width: PORTRAIT,
          height: PORTRAIT,
          borderRadius: PORTRAIT,
          background: tone.accent,
          color: "#ffffff",
          fontFamily: "Archivo Expanded",
          fontSize: px(46),
          margin: `${px(12)}px 0`,
        }}
      >
        {photo ? (
          <StoryImg
            src={photo}
            width={PORTRAIT}
            height={PORTRAIT}
            style={{ borderRadius: PORTRAIT }}
          />
        ) : (
          profileInitials(name, name)
        )}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
          gap: px(6),
        }}
      >
        <DisplayText size={32}>{name}</DisplayText>
        <Line size={14} weight={600} lines={2}>
          {character.title.name}
        </Line>
        <Line size={13}>
          {t("stories.character.votes", { count: character.votes })}
        </Line>
      </div>
    </ImageColumn>
  );
}
