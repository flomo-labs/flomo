import type { ReactNode } from "react";
import { cardVariants } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { RewatchDisplay } from "../rewatch-display";
import type { RewatchTone } from "../rewatch-tone";

// Cartão da página do Rewatch: rótulo, número ou nome em tipografia de capa e
// uma linha de apoio. `children` entra depois, para os blocos com lista,
// gráfico ou pôsteres. Usa a forma do `Card` e troca só a cor pelo tom.
export function RewatchCard({
  tone = "surface",
  label,
  display,
  size = "lg",
  accent = false,
  note,
  children,
  className,
}: {
  tone?: RewatchTone;
  label: string;
  display?: string;
  size?: "giant" | "xl" | "lg" | "md" | "sm" | "xs";
  // Número ou nome na cor de destaque do tom.
  accent?: boolean;
  note?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section
      data-rewatch-tone={tone}
      className={cn(
        cardVariants({ padding: "none" }),
        "@container flex min-w-0 flex-1 flex-col gap-3 bg-rewatch p-5 text-rewatch-foreground md:min-w-64",
        className,
      )}
    >
      <h2 className="text-sm font-semibold text-rewatch-soft">{label}</h2>
      {display ? (
        <RewatchDisplay
          size={size}
          className={accent ? "text-rewatch-accent" : undefined}
        >
          {display}
        </RewatchDisplay>
      ) : null}
      {note ? (
        <p className="text-sm font-medium text-rewatch-soft">{note}</p>
      ) : null}
      {children}
    </section>
  );
}
