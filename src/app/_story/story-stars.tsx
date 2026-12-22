// Estrelas da imagem do story, em meias estrelas (1 a 10). Desenho do app
// (`StarIcon`), em SVG solto porque o gerador não usa as classes do Tailwind.
const PATH =
  "M394 480a16 16 0 01-9.39-3L256 383.76 127.39 477a16 16 0 01-24.55-18.08L153 310.35 23 221.2a16 16 0 019-29.2h160.38l48.4-148.95a16 16 0 0130.4 0l48.4 149H480a16 16 0 019.05 29.2L359 310.35l50.13 148.53A16 16 0 01394 480z";

function Star({
  size,
  fill,
  stroke,
  strokeOpacity,
}: {
  size: number;
  fill: string;
  stroke: string;
  strokeOpacity?: number;
}) {
  return (
    <svg width={size} height={size} viewBox="-24 -24 560 560">
      <path
        d={PATH}
        fill={fill}
        stroke={stroke}
        strokeOpacity={strokeOpacity}
        strokeWidth={28}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StoryStars({
  halfStars,
  size,
  gap,
  color,
  emptyColor,
  emptyOpacity,
}: {
  halfStars: number;
  size: number;
  gap: number;
  color: string;
  emptyColor: string;
  emptyOpacity?: number;
}) {
  return (
    <div style={{ display: "flex", gap, marginTop: 48 }}>
      {[0, 1, 2, 3, 4].map((i) => {
        const filled = Math.min(2, Math.max(0, halfStars - i * 2));
        return (
          <div
            key={i}
            style={{
              display: "flex",
              position: "relative",
              width: size,
              height: size,
            }}
          >
            <Star
              size={size}
              fill="none"
              stroke={emptyColor}
              strokeOpacity={emptyOpacity}
            />
            {filled > 0 && (
              <div
                style={{
                  display: "flex",
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: (size * filled) / 2,
                  height: size,
                  overflow: "hidden",
                }}
              >
                <Star size={size} fill={color} stroke={color} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
