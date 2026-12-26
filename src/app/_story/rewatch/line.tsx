import { px } from "./scale";

// Texto cortado em `lines` linhas, para um nome comprido não empurrar o resto.
export function Line({
  children,
  size,
  weight = 500,
  color,
  lines = 1,
}: {
  children: string;
  size: number;
  weight?: 500 | 600 | 700 | 800;
  color?: string;
  lines?: number;
}) {
  return (
    <span
      style={{
        display: "block",
        maxWidth: "100%",
        fontSize: px(size),
        fontWeight: weight,
        color,
        lineClamp: lines,
      }}
    >
      {children}
    </span>
  );
}
