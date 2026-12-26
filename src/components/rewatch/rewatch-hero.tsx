import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { FilmHoles } from "./film-holes";
import { RewatchDisplay } from "./rewatch-display";
import type { RewatchText } from "./format";

// Cartão de abertura do Rewatch. `children` é a ação (assistir aos stories).
// Os stories nascem deste cartão e voltam para ele (`data-hero`).
export function RewatchHero({
  text: { t },
  year,
  lastDay,
  children,
  className,
}: {
  text: RewatchText;
  year: number;
  // "10 de janeiro".
  lastDay: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section
      data-hero=""
      data-rewatch-tone="pink"
      className={cn(
        "@container flex flex-col gap-3.5 overflow-hidden rounded-card bg-rewatch p-7 text-rewatch-foreground md:p-12",
        className,
      )}
    >
      <p className="text-sm font-semibold">{t("hero.eyebrow")}</p>
      <RewatchDisplay as="h1" size="xl">
        {t("hero.title", { year })}
      </RewatchDisplay>
      <p className="font-medium">{t("hero.note", { day: lastDay })}</p>
      {children}
      <FilmHoles count={40} className="-mr-12 gap-2.5" />
    </section>
  );
}
