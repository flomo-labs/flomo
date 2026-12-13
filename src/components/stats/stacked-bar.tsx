import { ChartDataTable } from "./chart-data-table";
import { ChartSwatch, TONE_FILL, type ChartTone } from "./chart-tones";
import { cn } from "@/lib/utils";

export type StackedBarSegment = {
  key: string;
  label: string;
  value: number;
  tone: ChartTone;
};

// Barra empilhada horizontal (ex.: a Biblioteca por situação). A legenda traz
// o nome e o número de cada parte, então nada depende só da cor; a tabela
// para leitor de tela repete os valores.
export function StackedBar({
  segments,
  ariaLabel,
  labelHeader,
  valueHeader,
  formatValue = String,
  showLegend = true,
  className,
}: {
  segments: StackedBarSegment[];
  ariaLabel: string;
  labelHeader: string;
  valueHeader: string;
  formatValue?: (value: number) => string;
  // Falso quando a legenda vai no rodapé do cartão (`StackedBarLegend`).
  showLegend?: boolean;
  className?: string;
}) {
  const visible = segments.filter((s) => s.value > 0);
  return (
    <figure
      aria-label={ariaLabel}
      className={cn("m-0 flex flex-col gap-3", className)}
    >
      <div
        aria-hidden
        className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-surface-raised"
      >
        {visible.map((s) => (
          <div
            key={s.key}
            className={cn(
              "min-w-1 first:rounded-l-full last:rounded-r-full",
              TONE_FILL[s.tone],
            )}
            style={{ flexGrow: s.value, flexBasis: 0 }}
          />
        ))}
      </div>
      {showLegend ? (
        <StackedBarLegend segments={segments} formatValue={formatValue} />
      ) : null}
      <ChartDataTable
        caption={ariaLabel}
        headers={[labelHeader, valueHeader]}
        rows={segments.map((s) => [s.label, formatValue(s.value)])}
      />
    </figure>
  );
}

// Legenda da barra empilhada: nome e número de cada parte em duas colunas.
export function StackedBarLegend({
  segments,
  formatValue = String,
}: {
  segments: StackedBarSegment[];
  formatValue?: (value: number) => string;
}) {
  return (
    <ul aria-hidden className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
      {segments.map((s) => (
        <li key={s.key} className="flex items-center gap-2">
          <ChartSwatch tone={s.tone} />
          <span className="min-w-0 flex-1 truncate text-muted-foreground">
            {s.label}
          </span>
          <span className="font-medium tabular-nums">
            {formatValue(s.value)}
          </span>
        </li>
      ))}
    </ul>
  );
}
