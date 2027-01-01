"use client";

import { Icon } from "@/components/icon";
import { cn } from "@/lib/utils";
import { useState, type ReactNode } from "react";

// Seção de lista do Descobrir: título com a seta à direita e a lista em uma
// linha (`PosterRail`). Tocar no título abre a lista inteira em grade, sem sair
// da página, e a seta aponta para baixo; tocar de novo recolhe. A seta só
// aparece quando há o que abrir naquela largura (`has`), então um aviso de erro
// no lugar da lista não ganha um controle sem efeito.
export function ShelfSection({
  id,
  title,
  expandLabel,
  collapseLabel,
  children,
}: {
  id: string;
  title: string;
  // Rótulos de leitor de tela do título.
  expandLabel: string;
  collapseLabel: string;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <section
      aria-labelledby={id}
      data-expanded={expanded ? "" : undefined}
      className="group/shelf flex flex-col gap-3"
    >
      {/* O botão cobre a linha inteira (`after:`), com a seta na ponta. */}
      <div className="relative flex min-h-control-sm items-center justify-between gap-3 pointer-coarse:min-h-touch">
        <h2 id={id} className="min-w-0 text-section-title-lg">
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={`${title}: ${expanded ? collapseLabel : expandLabel}`}
            onClick={() => setExpanded((value) => !value)}
            className="rounded-field text-left outline-none after:absolute after:inset-0 after:rounded-field focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
          >
            {title}
          </button>
        </h2>
        <Icon
          name="chevronForward"
          className={cn(
            "size-5 shrink-0 text-muted-foreground transition-transform duration-base ease-standard group-not-has-[ol>li:nth-child(4)]/shelf:invisible sm:group-not-has-[ol>li:nth-child(5)]/shelf:invisible lg:group-not-has-[ol>li:nth-child(7)]/shelf:invisible",
            expanded && "rotate-90",
          )}
        />
      </div>
      {children}
    </section>
  );
}
