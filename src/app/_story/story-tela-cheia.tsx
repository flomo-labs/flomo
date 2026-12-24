import { StoryAvatar } from "./story-avatar";
import { StoryImg } from "./story-img";
import type { StoryLayoutProps } from "./story-layout";
import { StoryStars } from "./story-stars";
import { episodeCode, movieLine, titleSize, watchedLine } from "./story-text";
import { STORY_COLORS as C, STORY_SIZE } from "./story-theme";

export const TELA_CHEIA_POSTER = STORY_SIZE;
export const TELA_CHEIA_AVATAR = 72;

// Modelo "Tela cheia": o pôster ocupa a tela, com um degradê sob o texto. A
// base é quase preta para o logotipo do próprio pôster não competir com o rodapé.
export function StoryTelaCheia({
  card,
  initials,
  poster,
  avatar,
}: StoryLayoutProps) {
  return (
    <div
      style={{
        ...STORY_SIZE,
        display: "flex",
        position: "relative",
        background: C.background,
        color: C.white,
        fontFamily: "Inter",
      }}
    >
      {poster && (
        <StoryImg
          src={poster}
          {...TELA_CHEIA_POSTER}
          style={{ position: "absolute", top: 0, left: 0 }}
        />
      )}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          ...STORY_SIZE,
          backgroundImage:
            "linear-gradient(to top, rgba(0, 0, 0, 0.99) 0%, rgba(0, 0, 0, 0.98) 18%, rgba(0, 0, 0, 0.82) 28%, rgba(0, 0, 0, 0.5) 46%, rgba(0, 0, 0, 0) 70%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 80,
          right: 80,
          bottom: 300,
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
        }}
      >
        {card.kind === "episode" && (
          <span
            style={{
              marginBottom: 28,
              padding: "10px 24px",
              borderRadius: 999,
              background: "rgba(255, 104, 151, 0.22)",
              color: C.primaryOnPhoto,
              fontSize: 34,
              fontWeight: 700,
            }}
          >
            {episodeCode(card.seasonNumber, card.episodeNumber)}
          </span>
        )}
        <div
          style={{
            display: "block",
            maxWidth: "100%",
            fontSize: titleSize(card.title, { base: 96, small: 76, limit: 20 }),
            lineHeight: 1.05,
            fontWeight: 800,
            letterSpacing: "-0.015em",
            lineClamp: 3,
          }}
        >
          {card.title}
        </div>
        {(card.kind === "movie" || card.episodeName) && (
          <div
            style={{
              display: "block",
              maxWidth: "100%",
              marginTop: 16,
              fontSize: 38,
              lineHeight: 1.3,
              fontWeight: 500,
              color: C.whiteSoft,
              lineClamp: 2,
            }}
          >
            {card.kind === "movie" ? movieLine(card) : card.episodeName}
          </div>
        )}
        {card.halfStars !== null && (
          <StoryStars
            halfStars={card.halfStars}
            size={72}
            gap={10}
            color={C.primary}
            emptyColor={C.white}
            emptyOpacity={0.5}
          />
        )}
        <div
          style={{
            display: "flex",
            width: "100%",
            marginTop: 48,
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <StoryAvatar
              src={avatar}
              initials={initials}
              size={TELA_CHEIA_AVATAR}
              background="rgba(255, 255, 255, 0.2)"
              color={C.white}
            />
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ fontSize: 30, fontWeight: 700 }}>
                {`@${card.profile.handle}`}
              </span>
              {card.watchedLabel && (
                <span
                  style={{ fontSize: 28, fontWeight: 500, color: C.whiteSoft }}
                >
                  {watchedLine(card.watchedLabel)}
                </span>
              )}
            </div>
          </div>
          <span style={{ fontFamily: "Archivo Expanded", fontSize: 40 }}>
            Flomo
          </span>
        </div>
      </div>
    </div>
  );
}
