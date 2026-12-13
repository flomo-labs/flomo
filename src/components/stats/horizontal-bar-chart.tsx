import { ChartDataTable } from "./chart-data-table";
import { TONE_FILL } from "./chart-tones";
import type { Bar, BarSeries } from "./bar-chart";

// Barras horizontais, uma linha por período (ex.: um ano por linha). Serve
// quando há períodos demais para um eixo X legível, como "Tudo", que só
// cresce com o tempo: o rótulo fica à esquerda, o total à direita e a barra
// ocupa o resto, proporcional ao maior total. Mais recente em cima. Mesmas
// séries, cores e padrão do `BarChart`, e a mesma tabela para leitor de tela.
export function HorizontalBarChart({
  bars,
  series,
  ariaLabel,
  labelHeader,
  formatValue = String,
}: {
  bars: Bar[];
  series: BarSeries[];
  ariaLabel: string;
  labelHeader: string;
  formatValue?: (value: number) => string;
}) {
  const total = (b: Bar) =>
    series.reduce((sum, s) => sum + (b.values[s.key] ?? 0), 0);
  const max = Math.max(0, ...bars.map(total));
  const rows = [...bars].reverse();
  return (
    <figure aria-label={ariaLabel} className="m-0 flex flex-col gap-3">
      <ul
        aria-hidden
        className="m-0 flex list-none flex-col gap-1.5 p-0 md:gap-2"
      >
        {rows.map((b) => (
          <li
            key={b.id}
            className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-2 text-sm"
          >
            <span className="text-muted-foreground tabular-nums">
              {b.axisLabel ?? b.label}
            </span>
            <span className="flex h-4 md:h-6">
              {/* A barra tem a largura do total do período, então a ponta
                  arredondada fica em todas e não só na maior. */}
              <span
                className="flex h-full overflow-hidden rounded-sm"
                style={{ width: `${max === 0 ? 0 : (total(b) / max) * 100}%` }}
              >
                {series.map((s) => {
                  const v = b.values[s.key] ?? 0;
                  if (v <= 0) return null;
                  return (
                    <span
                      key={s.key}
                      className={TONE_FILL[s.tone]}
                      style={{ width: `${(v / total(b)) * 100}%` }}
                    />
                  );
                })}
              </span>
            </span>
            <span className="min-w-12 text-right font-medium tabular-nums">
              {formatValue(total(b))}
            </span>
          </li>
        ))}
      </ul>
      <ChartDataTable
        caption={ariaLabel}
        headers={[labelHeader, ...series.map((s) => s.label)]}
        rows={bars.map((b) => [
          b.label,
          ...series.map((s) => formatValue(b.values[s.key] ?? 0)),
        ])}
      />
    </figure>
  );
}
