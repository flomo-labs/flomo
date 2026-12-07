import Link from "next/link";
import { Icon } from "@/components/icon";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

// Título que é link para a lista completa: o texto herda o papel tipográfico
// de quem o usa e leva o chevron `muted` depois. Usado pelo `SectionHeader`
// (`href`) e pelo cartão do roadmap. `ariaLabel` diz aonde leva (várias seções
// na mesma tela). Alvo de 44px no toque, sem mudar o layout no mouse.
export function SectionTitleLink({
  href,
  ariaLabel,
  className,
  children,
}: {
  href: string;
  ariaLabel?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-label={ariaLabel}
      className={cn(
        "group/title-link relative inline-flex items-center rounded-field outline-none focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:after:absolute pointer-coarse:after:-inset-y-2 pointer-coarse:after:inset-x-0 pointer-coarse:after:content-['']",
        className,
      )}
    >
      {children}
      <Icon
        name="chevronForward"
        className="ml-1 size-5 shrink-0 text-muted-foreground transition-colors duration-fast ease-standard group-hover/title-link:text-foreground"
      />
    </Link>
  );
}
