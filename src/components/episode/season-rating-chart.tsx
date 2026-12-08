import Link from "next/link";
import { cn } from "@/lib/utils";

export type SeasonRatingPoint = {
  id: string;
  episodeNumber: number;
  // Média em estrelas (0,5 a 5); `null` se ainda ninguém avaliou.
  stars: number | null;
  // Texto lido no ponto, ex.: "Episódio 3: média 4,2".
  label: string;
};

const WIDTH = 288;
const HEIGHT = 120;
const PAD_X = 12;
const PAD_Y = 12;

// Gráfico de linha das médias dos episódios da temporada (eixo de 0 a 5
// estrelas). Cada ponto leva ao episódio; o atual fica em destaque. Com menos
// de dois episódios avaliados não há linha para mostrar.
export function SeasonRatingChart({
  heading,
  points,
  currentId,
  ariaLabel,
}: {
  heading: string;
  points: SeasonRatingPoint[];
  currentId: string;
  ariaLabel: string;
}) {
  if (points.filter((p) => p.stars !== null).length < 2) return null;
  const step = (WIDTH - PAD_X * 2) / (points.length - 1);
  const x = (i: number) => PAD_X + i * step;
  const y = (stars: number) => PAD_Y + (1 - stars / 5) * (HEIGHT - PAD_Y * 2);
  // Episódios sem nota quebram a linha em trechos.
  const segments: string[] = [];
  let run: string[] = [];
  points.forEach((p, i) => {
    if (p.stars === null) {
      if (run.length > 1) segments.push(run.join(" "));
      run = [];
      return;
    }
    run.push(`${x(i).toFixed(1)},${y(p.stars).toFixed(1)}`);
  });
  if (run.length > 1) segments.push(run.join(" "));

  return (
    <section aria-label={ariaLabel} className="flex flex-col gap-2">
      <h2 className="px-3 text-card-title font-bold">{heading}</h2>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full overflow-visible"
        role="group"
        aria-label={ariaLabel}
      >
        {[0, 2.5, 5].map((stars) => (
          <line
            key={stars}
            x1={PAD_X}
            x2={WIDTH - PAD_X}
            y1={y(stars)}
            y2={y(stars)}
            className="stroke-border"
            strokeWidth={1}
            strokeDasharray={stars === 0 ? undefined : "3 3"}
          />
        ))}
        {segments.map((pts) => (
          <polyline
            key={pts}
            points={pts}
            fill="none"
            className="stroke-accent-text"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {points.map((p, i) =>
          p.stars === null ? null : (
            <Link key={p.id} href={`/episodio/${p.id}`} aria-label={p.label}>
              <title>{p.label}</title>
              <circle
                cx={x(i)}
                cy={y(p.stars)}
                r={p.id === currentId ? 5 : 3.5}
                className={cn(
                  "stroke-surface",
                  p.id === currentId ? "fill-accent-text" : "fill-primary",
                )}
                strokeWidth={2}
              />
            </Link>
          ),
        )}
      </svg>
    </section>
  );
}
