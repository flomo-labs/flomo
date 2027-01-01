import { Progress } from "@/components/ui/progress";
import type { ProgressTone } from "@/domain/library/progress-tone";
import { cn } from "@/lib/utils";

// Cor de preenchimento por situação (tokens `primary`, `success`, `info`,
// `warning` e `destructive`).
const TONE_CLASS: Record<ProgressTone, string> = {
  watching: "bg-primary",
  upToDate: "bg-success",
  completed: "bg-info",
  paused: "bg-warning",
  dropped: "bg-destructive",
};

// Barra de andamento de uma série com a cor da situação. `overlay` põe a barra
// dentro do pôster, na parte inferior (use dentro de um pai `relative`), numa
// base escura afastada das bordas, para ler sobre qualquer imagem, inclusive
// pôsteres claros.
export function LibraryProgress({
  value,
  max = 100,
  tone,
  label,
  overlay = false,
  className,
}: {
  value: number;
  max?: number;
  tone: ProgressTone;
  label: string;
  overlay?: boolean;
  className?: string;
}) {
  const bar = (
    <Progress
      value={value}
      max={max}
      aria-label={label}
      indicatorClassName={TONE_CLASS[tone]}
      trackClassName={overlay ? "h-1 bg-white/30" : undefined}
      className={cn(className)}
    />
  );
  if (!overlay) return bar;
  return (
    <div className="pointer-events-none absolute inset-x-1.5 bottom-1.5 rounded-full bg-black/50 p-0.5">
      {bar}
    </div>
  );
}
