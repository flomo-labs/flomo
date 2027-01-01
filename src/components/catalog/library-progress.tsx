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
// dentro do pôster, na parte inferior (use dentro de um pai `relative`), com
// trilha escura e um degradê escuro suave por trás (só onde há barra) para ler
// sobre qualquer imagem, inclusive pôsteres claros.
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
      indicatorClassName={cn(TONE_CLASS[tone], overlay && "bg-linear-to-b from-white/30 to-black/30")}
      trackClassName={overlay ? "h-1.5 bg-black/50" : undefined}
      className={cn(className)}
    />
  );
  if (!overlay) return bar;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 rounded-b-poster bg-gradient-to-t from-black/50 to-transparent px-2 pt-6 pb-2">
      {bar}
    </div>
  );
}
