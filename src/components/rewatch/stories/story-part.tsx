import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Texto do story que a cena mostra quando o objeto sai da frente. Ocupa o
// quadro inteiro: as cenas contam com as posições dele.
export function StoryPart({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div data-part="" className={cn("absolute inset-0", className)}>
      {children}
    </div>
  );
}
