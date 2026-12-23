import type { CSSProperties } from "react";

// `img` puro: o gerador da imagem não entende `next/image`.
export function StoryImg({
  src,
  width,
  height,
  style,
}: {
  src: string;
  width: number;
  height: number;
  style?: CSSProperties;
}) {
  return <img alt="" src={src} width={width} height={height} style={style} />;
}
