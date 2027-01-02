"use client";

import { ChartDataTable } from "./chart-data-table";
import { ChartSwatch, TONE_FILL, type ChartTone } from "./chart-tones";
import { cn } from "@/lib/utils";

export type BarSeries = { key: string; label: string; tone: ChartTone };
export type Bar = {
  id: string;
  // Nome completo, lido e mostrado na tabela (ex.: "agosto de 2026").
  label: string;
  // Rótulo curto sob a barra (ex.: "A"); omita nas barras sem rótulo.
  axisLabel?: string;
  // Valor de cada série (empilhadas na ordem de `series`, de baixo para cima).
  values: Record<string, number>;
};

// Gráfico de barras empilhadas, só com CSS: altura proporcional ao maior total.
// Com `onSelect` cada barra vira botão (a barra tocada define o número do
// detalhe); a coluna toda é o alvo, com 44px de largura no toque e rolagem
// lateral quando há muitas barras (sem `onSelect` as barras só ilustram e
// sempre cabem na largura, sem rolagem). Sem animação. A tabela para leitor de tela
// traz os mesmos números, e a legenda só aparece com mais de uma série.
export function BarChart({
  bars,
  series,
  ariaLabel,
  labelHeader,
  formatValue = String,
  selectedId,
  onSelect,
  selectLabel,
  compact = false,
  showLegend = true,
  className,
}: {
  bars: Bar[];
  series: BarSeries[];
  ariaLabel: string;
  labelHeader: string;
  formatValue?: (value: number) => string;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  // Nome acessível do botão da barra, ex.: (bar) => `Ver ${bar.label}`.
  selectLabel?: (bar: Bar) => string;
  // Versão baixa para cartões do resumo (4rem em vez de 9rem).
  compact?: boolean;
  // Falso quando a legenda vai no rodapé do cartão (`ChartLegend`).
  showLegend?: boolean;
  className?: string;
}) {
  const total = (b: Bar) =>
    series.reduce((sum, s) => sum + (b.values[s.key] ?? 0), 0);
  const max = Math.max(0, ...bars.map(total));
  const interactive = Boolean(onSelect);
  const hasAxis = bars.some((b) => b.axisLabel);
  return (
    <figure
      aria-label={ariaLabel}
      className={cn("m-0 flex flex-col gap-3", className)}
    >
      <div
        className={cn(
          // Só o gráfico tocável rola; o ilustrativo sempre cabe e corta o excesso.
          interactive ? "overflow-x-auto" : "overflow-x-clip",
          hasAxis && "px-4",
        )}
      >
        <ul
          className={cn(
            "flex min-w-full items-stretch",
            compact ? "gap-0.5 md:gap-1" : "gap-1",
            compact ? "h-16" : "h-36",
          )}
        >
          {bars.map((b) => {
            const selected = selectedId === b.id;
            const column = (
              <>
                <span className="flex flex-1 flex-col-reverse items-stretch justify-start">
                  {series.map((s) => {
                    const v = b.values[s.key] ?? 0;
                    if (v <= 0 || max === 0) return null;
                    return (
                      <span
                        key={s.key}
                        className={cn(
                          "min-h-0.5 first:rounded-b-sm last:rounded-t-sm",
                          TONE_FILL[s.tone],
                        )}
                        style={{ height: `${(v / max) * 100}%` }}
                      />
                    );
                  })}
                </span>
                <span className="mt-1 h-0.5 rounded-full bg-border" />
                {hasAxis ? (
                  <span className="relative mt-1 h-4 text-caption leading-4 text-muted-foreground">
                    {/* Fora do fluxo: o texto largo não alarga a barra nem cria rolagem. */}
                    <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">
                      {b.axisLabel}
                    </span>
                  </span>
                ) : null}
              </>
            );
            return (
              <li
                key={b.id}
                className={cn(
                  "flex min-w-0 flex-1 flex-col",
                  interactive && "pointer-coarse:min-w-11",
                )}
              >
                {interactive ? (
                  <button
                    type="button"
                    aria-pressed={selected}
                    aria-label={selectLabel?.(b) ?? b.label}
                    onClick={() => onSelect?.(b.id)}
                    className={cn(
                      "flex h-full flex-col rounded-sm px-px outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      selected ? "bg-surface-raised" : "hover:bg-muted/50",
                    )}
                  >
                    {column}
                  </button>
                ) : (
                  <span
                    aria-hidden
                    className={cn("flex h-full flex-col", !compact && "px-px")}
                  >
                    {column}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      {showLegend && series.length > 1 ? (
        <ul
          aria-hidden
          className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground"
        >
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-2">
              <ChartSwatch tone={s.tone} />
              {s.label}
            </li>
          ))}
        </ul>
      ) : null}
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
