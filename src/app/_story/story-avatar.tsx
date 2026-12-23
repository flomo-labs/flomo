import { StoryImg } from "./story-img";

// Foto ou iniciais na imagem do story.
export function StoryAvatar({
  src,
  initials,
  size,
  background,
  color,
}: {
  src: string | null;
  initials: string;
  size: number;
  background: string;
  color: string;
}) {
  if (src) {
    return (
      <StoryImg
        src={src}
        width={size}
        height={size}
        style={{ borderRadius: size }}
      />
    );
  }
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: size,
        height: size,
        borderRadius: size,
        background,
        color,
        fontSize: Math.round(size * 0.36),
        fontWeight: 600,
      }}
    >
      {initials}
    </div>
  );
}
