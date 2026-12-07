import { MOBILE_NAV_ICONS } from "./nav-icons";
import type { NavItem } from "./nav-items";
import { NavPillLink } from "./nav-pill-link";

// Pílula flutuante do celular (versão B: translúcida, sem desfoque), só para
// quem está logado. `data-bottom-nav` faz o globals.css reservar o espaço dela
// no fim da página. A pílula do topo no desktop é a `HeaderNav` (#548).
export function FloatingNav({ items }: { items: NavItem[] }) {
  return (
    <nav
      aria-label="Navegação principal"
      data-bottom-nav
      className="fixed left-[max(0.75rem,env(safe-area-inset-left))] right-[max(0.75rem,env(safe-area-inset-right))] bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-nav mx-auto max-w-md rounded-full border border-border bg-nav-surface p-1 shadow-elevation-1 md:hidden"
    >
      <ul className="flex items-stretch">
        {items.map((item) => (
          <li key={item.href} className="flex flex-1">
            <NavPillLink item={item} icons={MOBILE_NAV_ICONS} layout="stack" />
          </li>
        ))}
      </ul>
    </nav>
  );
}
