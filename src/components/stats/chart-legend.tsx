import { ChartSwatch, type ChartTone } from "./chart-tones";

export type ChartLegendItem = {
  key: string;
  label: string;
  tone: ChartTone;
};

// Legenda de série (quadradinho com o mesmo preenchimento e o mesmo padrão da
// barra, mais o nome). Fica no rodapé do `MetricCard`, fora do gráfico, para
// alinhar cartões lado a lado. `aria-hidden`: a tabela do gráfico já diz tudo.
export function ChartLegend({ items }: { items: ChartLegendItem[] }) {
  return (
    <ul
      aria-hidden
      className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground"
    >
      {items.map((s) => (
        <li key={s.key} className="flex items-center gap-2">
          <ChartSwatch tone={s.tone} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}
