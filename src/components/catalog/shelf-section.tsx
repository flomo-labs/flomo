"use client";

import { Icon } from "@/components/icon";
import { SectionHeader } from "@/components/section-header";
import { cn } from "@/lib/utils";
import { useState, type ReactNode } from "react";

// Seção de prateleira do Descobrir. No celular (< 640px) mostra só as
// primeiras linhas (6 pôsteres, duas linhas de 3 colunas) e o título ganha uma
// seta, como "Ver tudo ›" do cabeçalho: tocar no título abre o resto da lista
// sem sair da página e a seta aponta para baixo; tocar de novo recolhe. De
// 640px em diante mostra tudo e o título é só texto.
// Quem esconde os extras é o CSS (`nth-child`), então a lista inteira vem do
// servidor e não troca de layout ao hidratar. A seta só aparece se a lista
// tem mais de 6 itens (`has`), então um aviso de erro no lugar da lista não
// ganha um controle sem efeito.
// O 6 está também no `n+7` do CSS abaixo: mudar os dois juntos.
export function ShelfSection({
  id,
  title,
  expandLabel,
  collapseLabel,
  children,
}: {
  id: string;
  title: string;
  // Rótulos de leitor de tela do título quando é um controle (celular).
  expandLabel: string;
  collapseLabel: string;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <section
      aria-labelledby={id}
      data-collapsed={expanded ? undefined : "true"}
      className="group/shelf flex flex-col gap-3 max-sm:data-[collapsed=true]:[&_ol>li:nth-child(n+7)]:hidden"
    >
      <SectionHeader
        id={id}
        size="lg"
        title={
          <>
            <span className="sm:hidden">
              <button
                type="button"
                aria-expanded={expanded}
                aria-label={`${title}: ${expanded ? collapseLabel : expandLabel}`}
                onClick={() => setExpanded((value) => !value)}
                className="inline-flex items-center rounded-field text-left"
              >
                {title}
                <Icon
                  name="chevronForward"
                  className={cn(
                    "ml-1 size-5 text-muted-foreground transition-transform group-not-has-[ol>li:nth-child(7)]/shelf:hidden duration-base ease-standard",
                    expanded && "rotate-90",
                  )}
                />
              </button>
            </span>
            <span className="max-sm:hidden">{title}</span>
          </>
        }
      />
      {children}
    </section>
  );
}
