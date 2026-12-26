import type { RewatchMedal } from "@/contracts/rewatch-card";
import type { ViewerProfileId } from "@/domain/recap/profile";
import { rewatchCardColors } from "./rewatch-card-theme";
import { StoryAvatar } from "./story-avatar";
import { StoryImg } from "./story-img";
import { STORY_SIZE } from "./story-theme";

export const REWATCH_MEDAL_SIDE = 660;
export const REWATCH_POSTER = { width: 216, height: 324 };
export const REWATCH_AVATAR = 72;

export type RewatchCardProps = {
  id: ViewerProfileId;
  medal: RewatchMedal;
  brand: string;
  site: string;
  team: string;
  phrase: string;
  insignia: string;
  // Data URL, ou nulo para o título sem pôster.
  posters: (string | null)[];
  facts: { label: string; value: string }[];
  // Nulo quando a pessoa esconde nome e foto.
  owner: { name: string; initials: string; avatar: string | null } | null;
};

export function RewatchCard({
  id,
  medal,
  brand,
  site,
  team,
  phrase,
  insignia,
  posters,
  facts,
  owner,
}: RewatchCardProps) {
  const color = rewatchCardColors(id, medal);
  return (
    <div
      style={{
        ...STORY_SIZE,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: "96px 88px",
        background: color.background,
        color: color.foreground,
        fontFamily: "Inter",
      }}
    >
      <span style={{ fontFamily: "Archivo Expanded", fontSize: 40 }}>
        {brand}
      </span>
      <StoryImg
        src={insignia}
        width={REWATCH_MEDAL_SIDE}
        height={REWATCH_MEDAL_SIDE}
        style={{ marginTop: 44 }}
      />
      <span
        style={{
          marginTop: 28,
          fontFamily: "Archivo Expanded",
          fontSize: 76,
          color: color.accent,
        }}
      >
        {team}
      </span>
      <span style={{ marginTop: 12, fontSize: 38, fontWeight: 600 }}>
        {phrase}
      </span>
      <div style={{ display: "flex", gap: 28, marginTop: 56 }}>
        {posters.map((poster, i) =>
          poster ? (
            <StoryImg
              key={i}
              src={poster}
              {...REWATCH_POSTER}
              style={{ borderRadius: 20 }}
            />
          ) : (
            <div
              key={i}
              style={{
                display: "flex",
                ...REWATCH_POSTER,
                borderRadius: 20,
                background: "rgba(255, 255, 255, 0.12)",
              }}
            />
          ),
        )}
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          width: "100%",
          marginTop: 56,
          rowGap: 32,
        }}
      >
        {facts.map((fact) => (
          <div
            key={fact.label}
            style={{ display: "flex", flexDirection: "column", width: "50%" }}
          >
            <span style={{ fontSize: 30, fontWeight: 500, color: color.soft }}>
              {fact.label}
            </span>
            <span
              style={{
                display: "block",
                maxWidth: 420,
                fontSize: 48,
                fontWeight: 800,
                lineClamp: 1,
              }}
            >
              {fact.value}
            </span>
          </div>
        ))}
      </div>
      <div
        style={{
          display: "flex",
          width: "100%",
          marginTop: "auto",
          alignItems: "center",
          justifyContent: owner ? "space-between" : "center",
          fontSize: 32,
          fontWeight: 600,
        }}
      >
        {owner && (
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <StoryAvatar
              src={owner.avatar}
              initials={owner.initials}
              size={REWATCH_AVATAR}
              background="rgba(255, 255, 255, 0.16)"
              color={color.foreground}
            />
            <span style={{ display: "block", maxWidth: 520, lineClamp: 1 }}>
              {owner.name}
            </span>
          </div>
        )}
        <span style={{ color: color.soft }}>{site}</span>
      </div>
    </div>
  );
}
