"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";

// Texto longo limitado a 4 linhas com "Ver mais" (divulgação progressiva, HIG).
// Texto curto não mostra o botão. O texto inteiro continua no DOM, então
// leitor de tela e busca não perdem nada.
const LONG_TEXT = 240;

export function ExpandableText({
  text,
  moreLabel,
  lessLabel,
  className,
}: {
  text: string;
  moreLabel: string;
  lessLabel: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const long = text.length > LONG_TEXT;
  return (
    <div className="flex flex-col items-start gap-1">
      <p id={id} className={cn(long && !open && "line-clamp-4", className)}>
        {text}
      </p>
      {long ? (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className="text-sm font-medium text-accent-text hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none rounded-full"
        >
          {open ? lessLabel : moreLabel}
        </button>
      ) : null}
    </div>
  );
}
