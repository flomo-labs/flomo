import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Coluna de texto que começa embaixo do cabeçalho do story.
export function StoryText({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "@container absolute inset-x-6 top-24 flex flex-col gap-2",
        className,
      )}
    >
      {children}
    </div>
  );
}
