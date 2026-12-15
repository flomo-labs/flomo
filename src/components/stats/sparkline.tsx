import { ChartDataTable } from "./chart-data-table";
import { TONE_STROKE, type ChartTone } from "./chart-tones";
import { cn } from "@/lib/utils";

export type SparklinePoint = {
  label: string;
  value: number;
  // Rótulo curto sob o ponto (eixo X); omita nos pontos sem rótulo.
  axisLabel?: string;
};

const W = 120;
const H = 32;
const PAD = 2;

// Mini gráfico de linha, um ponto por balde (dia, mês ou ano). O eixo X mostra
// só os rótulos que cada ponto traz em `axisLabel`; sem eixo Y, porque o número
// que importa fica no `MetricCard`. A tabela para leitor de
// tela traz os mesmos valores. Sem animação, então nada a desligar com
// `prefers-reduced-motion`.
export function Sparkline({
  points,
  ariaLabel,
  valueHeader,
  labelHeader,
  formatValue = String,
  tone = "primary",
  height = H,
  className,
}: {
  points: SparklinePoint[];
  // Resumo lido antes da tabela, ex.: "Tempo assistido por dia".
  ariaLabel: string;
  labelHeader: string;
  valueHeader: string;
  formatValue?: (value: number) => string;
  tone?: ChartTone;
  // Altura desenhada em px (a linha não distorce: o traço não escala).
  height?: number;
  className?: string;
}) {
  const max = Math.max(0, ...points.map((p) => p.value));
  const x = (i: number) =>
    points.length < 2 ? W / 2 : PAD + (i * (W - PAD * 2)) / (points.length - 1);
  const y = (v: number) =>
    max === 0 ? H - PAD : H - PAD - (v / max) * (H - PAD * 2);
  const path = points.map(
    (p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`,
  );
  const hasAxis = points.some((p) => p.axisLabel);
  return (
    <figure aria-label={ariaLabel} className={cn("m-0", className)}>
      <div className={cn(hasAxis && "px-4")}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          aria-hidden
          height={height}
          className="w-full overflow-visible"
        >
          <line
            x1={PAD}
            x2={W - PAD}
            y1={H - PAD}
            y2={H - PAD}
            className="stroke-border"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          {points.length > 1 ? (
            <polyline
              points={path.join(" ")}
              fill="none"
              className={TONE_STROKE[tone]}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
        </svg>
        {hasAxis ? (
          <div
            aria-hidden
            className="relative mt-1 h-4 text-caption leading-4 text-muted-foreground"
          >
            {points.map((p, i) =>
              p.axisLabel ? (
                <span
                  key={i}
                  className="absolute -translate-x-1/2 whitespace-nowrap"
                  style={{ left: `${(x(i) / W) * 100}%` }}
                >
                  {p.axisLabel}
                </span>
              ) : null,
            )}
          </div>
        ) : null}
      </div>
      <ChartDataTable
        caption={ariaLabel}
        headers={[labelHeader, valueHeader]}
        rows={points.map((p) => [p.label, formatValue(p.value)])}
      />
    </figure>
  );
}
