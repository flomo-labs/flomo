import { cn } from "@/lib/utils";

// Cores dos gráficos (#563): só tokens do design system, então valem nos dois
// temas. `imported` não depende só da cor: leva listras (padrão) e legenda.
export type ChartTone =
  | "primary"
  | "success"
  | "info"
  | "warning"
  | "destructive"
  | "muted"
  | "imported";

// Listras em ladrilho de 8px: o ladrilho tem diagonais que emendam, então as
// listras ficam regulares em qualquer posição, tamanho de barra e densidade de
// tela. Um degradê repetido com período fracionário em 135° cai em pixels
// diferentes a cada listra e fica irregular.
const STRIPES =
  "bg-[linear-gradient(135deg,var(--surface)_25%,transparent_25%,transparent_50%,var(--surface)_50%,var(--surface)_75%,transparent_75%)] bg-[length:8px_8px]";

export const TONE_FILL: Record<ChartTone, string> = {
  primary: "bg-primary",
  success: "bg-success",
  info: "bg-info",
  warning: "bg-warning",
  destructive: "bg-destructive",
  muted: "bg-muted-foreground",
  imported: `bg-muted-foreground ${STRIPES}`,
};

export const TONE_STROKE: Record<ChartTone, string> = {
  primary: "stroke-primary",
  success: "stroke-success",
  info: "stroke-info",
  warning: "stroke-warning",
  destructive: "stroke-destructive",
  muted: "stroke-muted-foreground",
  imported: "stroke-muted-foreground",
};

// Quadradinho da legenda: o mesmo preenchimento (e o mesmo padrão) da barra.
export function ChartSwatch({
  tone,
  className,
}: {
  tone: ChartTone;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn("size-3 shrink-0 rounded-sm", TONE_FILL[tone], className)}
    />
  );
}
