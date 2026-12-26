import { StoryImg } from "../story-img";
import { px } from "./scale";

// Pôster na imagem, com o mesmo espaço quando o título não tem.
export function ImagePoster({
  src,
  width,
}: {
  src: string | null;
  // Em pontos do quadro. A altura segue 2:3.
  width: number;
}) {
  const size = { width: px(width), height: px(width * 1.5) };
  const borderRadius = px(8);
  return src ? (
    <StoryImg src={src} {...size} style={{ borderRadius }} />
  ) : (
    <div
      style={{
        display: "flex",
        flexShrink: 0,
        ...size,
        borderRadius,
        background: "rgba(127, 127, 127, 0.25)",
      }}
    />
  );
}
