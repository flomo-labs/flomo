import type { ReactNode } from "react";
import { StoryAvatar } from "../story-avatar";
import { STORY_SIZE } from "../story-theme";
import { px } from "./scale";
import type { ImageTone } from "./tones";

export type ImageOwner = {
  name: string;
  initials: string;
  avatar: string | null;
};

// Moldura das imagens dos stories: a marca no topo, o conteúdo no meio e, no
// rodapé, quem compartilha (quando a pessoa quer) e o endereço.
export function StoryImageFrame({
  tone,
  brand,
  site,
  owner,
  children,
}: {
  tone: ImageTone;
  brand: string;
  site: string;
  owner: ImageOwner | null;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        ...STORY_SIZE,
        display: "flex",
        flexDirection: "column",
        padding: `${px(30)}px ${px(24)}px ${px(26)}px`,
        background: tone.background,
        color: tone.foreground,
        fontFamily: "Inter",
      }}
    >
      <span style={{ fontFamily: "Archivo Expanded", fontSize: px(13) }}>
        {brand}
      </span>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          flexGrow: 1,
        }}
      >
        {children}
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: owner ? "space-between" : "center",
          fontSize: px(12),
          fontWeight: 600,
        }}
      >
        {owner && (
          <div style={{ display: "flex", alignItems: "center", gap: px(8) }}>
            <StoryAvatar
              src={owner.avatar}
              initials={owner.initials}
              size={px(26)}
              background="rgba(127, 127, 127, 0.3)"
              color={tone.foreground}
            />
            <span style={{ display: "block", maxWidth: px(190), lineClamp: 1 }}>
              {owner.name}
            </span>
          </div>
        )}
        <span>{site}</span>
      </div>
    </div>
  );
}
