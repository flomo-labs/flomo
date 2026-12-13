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

const STRIPES =
  "bg-[repeating-linear-gradient(135deg,transparent_0_3px,var(--surface)_3px_5px)]";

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
