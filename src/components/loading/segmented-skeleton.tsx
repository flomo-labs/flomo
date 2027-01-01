import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";

// Esqueleto do controle segmentado (abas e visões de uma tela).
export function SegmentedSkeleton({ className }: { className?: string }) {
  return (
    <Skeleton
      className={cn(
        "h-control pointer-coarse:h-12.5 w-full rounded-full",
        className,
      )}
    />
  );
}
