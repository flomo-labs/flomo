import { StoryAvatar } from "./story-avatar";
import { StoryImg } from "./story-img";
import { StoryStars } from "./story-stars";
import { episodeCode, movieLine, titleSize, watchedLine } from "./story-text";
import { STORY_COLORS as C, STORY_SIZE } from "./story-theme";
import type { StoryLayoutProps } from "./story-layout";

export const HOLOFOTE_POSTER = { width: 560, height: 840 };
export const HOLOFOTE_AVATAR = 80;

// Modelo "Holofote": pôster no centro sobre um brilho da cor da marca.
export function StoryHolofote({
  card,
  name,
  initials,
  poster,
  avatar,
}: StoryLayoutProps) {
  const handle = `@${card.profile.handle}`;
  return (
    <div
      style={{
        ...STORY_SIZE,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        position: "relative",
        padding: "200px 96px 280px",
        background: C.background,
        color: C.foreground,
        fontFamily: "Inter",
      }}
    >
      {/* Brilho atrás do pôster: em SVG, porque o gerador não desenha o
          `radial-gradient` elíptico do CSS. */}
      <svg
        width={1080}
        height={1100}
        viewBox="0 0 1080 1100"
        style={{ position: "absolute", left: 0, top: 260 }}
      >
        <defs>
          <radialGradient id="brilho">
            <stop offset="0%" stopColor="#e0246f" stopOpacity={0.32} />
            <stop offset="100%" stopColor="#e0246f" stopOpacity={0} />
          </radialGradient>
        </defs>
        <ellipse cx={540} cy={550} rx={700} ry={550} fill="url(#brilho)" />
      </svg>
      <div
        style={{
          display: "flex",
          width: "100%",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <StoryAvatar
            src={avatar}
            initials={initials}
            size={HOLOFOTE_AVATAR}
            background={C.surface}
            color={C.muted}
          />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 2,
              maxWidth: 600,
            }}
          >
            <span
              style={{
                display: "block",
                fontSize: 32,
                fontWeight: 700,
                lineClamp: 1,
              }}
            >
              {name ?? handle}
            </span>
            {name && (
              <span style={{ fontSize: 28, fontWeight: 500, color: C.muted }}>
                {handle}
              </span>
            )}
          </div>
        </div>
        <span style={{ fontFamily: "Archivo Expanded", fontSize: 44 }}>
          Flomo
        </span>
      </div>

      {poster ? (
        <StoryImg
          src={poster}
          {...HOLOFOTE_POSTER}
          style={{
            marginTop: 88,
            borderRadius: 36,
            boxShadow: "0 40px 120px rgba(0, 0, 0, 0.6)",
          }}
        />
      ) : (
        <div
          style={{
            display: "flex",
            marginTop: 88,
            ...HOLOFOTE_POSTER,
            borderRadius: 36,
            background: C.surface,
          }}
        />
      )}

      <div
        style={{
          display: "block",
          flexShrink: 0,
          marginTop: 64,
          maxWidth: "100%",
          fontSize: titleSize(card.title, { base: 72, small: 60, limit: 22 }),
          lineHeight: 1.1,
          fontWeight: 800,
          textAlign: "center",
          letterSpacing: "-0.01em",
          lineClamp: 2,
        }}
      >
        {card.title}
      </div>

      {card.kind === "movie" ? (
        <span
          style={{
            marginTop: 16,
            fontSize: 34,
            fontWeight: 500,
            color: C.muted,
          }}
        >
          {card.watchedLabel
            ? `${movieLine(card)} · assistido ${card.watchedLabel}`
            : movieLine(card)}
        </span>
      ) : (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 16,
              marginTop: 20,
            }}
          >
            <span
              style={{
                padding: "8px 20px",
                borderRadius: 999,
                background: "rgba(255, 104, 151, 0.12)",
                color: C.primary,
                fontSize: 30,
                fontWeight: 700,
              }}
            >
              {episodeCode(card.seasonNumber, card.episodeNumber)}
            </span>
            {card.episodeName && (
              <span
                style={{
                  display: "block",
                  maxWidth: 680,
                  fontSize: 34,
                  fontWeight: 500,
                  lineClamp: 1,
                }}
              >
                {card.episodeName}
              </span>
            )}
          </div>
          {card.watchedLabel && (
            <span
              style={{
                marginTop: 16,
                fontSize: 30,
                fontWeight: 500,
                color: C.muted,
              }}
            >
              {watchedLine(card.watchedLabel)}
            </span>
          )}
        </div>
      )}

      {card.halfStars !== null && (
        <StoryStars
          halfStars={card.halfStars}
          size={80}
          gap={12}
          color={C.primary}
          emptyColor={C.primary}
        />
      )}
    </div>
  );
}
