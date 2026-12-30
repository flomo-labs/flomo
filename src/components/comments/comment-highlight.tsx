"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const DURATION_MS = 2000;

// Contorno temporário no comentário a que um link levou (#747): rola até ele e
// some depois de 2 segundos, sem movimento.
export function CommentHighlight({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(true);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "center" });
    const timer = setTimeout(() => setOn(false), DURATION_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div
      ref={ref}
      data-highlight={on || undefined}
      className={cn(
        "rounded-field px-2 ring-2 ring-transparent transition-shadow duration-base",
        on && "ring-accent-text",
      )}
    >
      {children}
    </div>
  );
}
