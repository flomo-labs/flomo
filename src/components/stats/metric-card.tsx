import type { ReactNode } from "react";
import { Icon } from "@/components/icon";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type MetricDelta = {
  // Texto visível, ex.: "12%".
  text: string;
  direction: "up" | "down" | "flat";
  // Frase lida no lugar do texto, ex.: "12% a mais que o mês anterior".
  srText: string;
};

// Cartão de métrica das Estatísticas (#563): três faixas, cabeçalho (rótulo,
// número grande com unidade e variação opcional), corpo (o gráfico, em
// `children`) e rodapé (legenda, em `footer`). Dentro de uma grade, as faixas
// usam subgrade (`grid-rows-subgrid`): cartões lado a lado alinham cabeçalho,
// gráfico e legenda mesmo quando um deles não tem variação ou legenda. A variação
// leva seta, texto e frase para leitor de tela: a direção não depende da cor.
export function MetricCard({
  label,
  value,
  unit,
  delta,
  children,
  footer,
  className,
}: {
  label: string;
  value: ReactNode;
  unit?: ReactNode;
  delta?: MetricDelta;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <Card
      padding="lg"
      className={cn("row-span-3 grid grid-rows-subgrid gap-y-2", className)}
    >
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-3xl font-bold tabular-nums">{value}</span>
          {unit ? (
            <span className="text-sm text-muted-foreground">{unit}</span>
          ) : null}
        </p>
        {delta ? (
          <p className="flex items-center gap-1 text-sm text-muted-foreground">
            {delta.direction === "flat" ? (
              <span aria-hidden className="w-4 text-center">
                –
              </span>
            ) : (
              <Icon
                name="arrowUp"
                className={cn(
                  "size-4",
                  delta.direction === "down" && "rotate-180",
                )}
              />
            )}
            <span aria-hidden>{delta.text}</span>
            <span className="sr-only">{delta.srText}</span>
          </p>
        ) : null}
      </div>
      <div className="self-end">{children}</div>
      <div>{footer}</div>
    </Card>
  );
}
