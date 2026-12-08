"use client";

import { usePathname } from "next/navigation";
import { NAV_ICONS } from "./nav-icons";
import { isNavItemActive, type NavItem } from "./nav-items";
import { NavPillItem } from "./nav-pill-item";

// Pílula flutuante do celular (versão B: translúcida, sem desfoque), só para
// quem está logado. `data-bottom-nav` faz o globals.css reservar o espaço dela
// no fim da página. A pílula do topo no desktop é a `HeaderNav` (#548).
// O fundo do item ativo é um indicador único que desliza por `transform`
// (#570): os itens têm a mesma largura (`flex-1`), então a posição é
// `índice * 100%` da largura do indicador, sem medir nada no navegador e sem
// salto na primeira renderização. Sem item ativo, o indicador some.
export function FloatingNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const activeIndex = items.findIndex((item) =>
    isNavItemActive(item, pathname),
  );
  return (
    <nav
      aria-label="Navegação principal"
      data-bottom-nav
      className="fixed left-[max(0.75rem,env(safe-area-inset-left))] right-[max(0.75rem,env(safe-area-inset-right))] bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-nav mx-auto max-w-md rounded-full border border-border nav-glass bg-nav-surface p-1 shadow-elevation-1 md:hidden"
    >
      <ul className="relative flex items-stretch">
        <li
          aria-hidden
          className="absolute inset-y-0 left-0 rounded-full bg-nav-active transition-[transform,opacity] duration-slow ease-standard"
          style={{
            width: `${100 / items.length}%`,
            transform: `translateX(${Math.max(activeIndex, 0) * 100}%)`,
            opacity: activeIndex < 0 ? 0 : 1,
          }}
        />
        {items.map((item, index) => (
          <li key={item.href} className="flex flex-1">
            <NavPillItem
              item={item}
              icons={NAV_ICONS}
              layout="stack"
              active={index === activeIndex}
              ownHighlight={false}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}
