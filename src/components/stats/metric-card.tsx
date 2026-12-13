import Link from "next/link";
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
  aside,
  href,
  linkLabel,
  className,
}: {
  label: string;
  value: ReactNode;
  unit?: ReactNode;
  delta?: MetricDelta;
  children?: ReactNode;
  footer?: ReactNode;
  // Destaque secundário no canto do cabeçalho (ex.: média por dia), alinhado
  // à direita em telas largas e abaixo do número no celular.
  aside?: ReactNode;
  // Abre o detalhe do bloco: o rótulo vira o link e a área do cartão inteira
  // é o alvo de toque (um só foco), com chevron.
  href?: string;
  // Nome acessível do link, ex.: "Ver detalhes de Episódios".
  linkLabel?: string;
  className?: string;
}) {
  return (
    <Card
      padding="lg"
      interactive={Boolean(href)}
      className={cn(
        "relative row-span-3 grid grid-rows-subgrid gap-y-2",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="flex min-w-0 flex-1 basis-48 flex-col gap-2">
          {href ? (
            <Link
              href={href}
              aria-label={linkLabel}
              className="flex items-center justify-between gap-2 text-sm text-muted-foreground outline-none after:absolute after:inset-0 after:rounded-card focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
            >
              {label}
              <Icon name="chevronForward" className="size-4" />
            </Link>
          ) : (
            <p className="text-sm text-muted-foreground">{label}</p>
          )}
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
        {aside ? (
          <div className="flex flex-col gap-2 sm:text-right">{aside}</div>
        ) : null}
      </div>
      <div className="self-end">{children}</div>
      <div>{footer}</div>
    </Card>
  );
}
