import { DESKTOP_NAV_ICONS } from "./nav-icons";
import type { NavItem } from "./nav-items";
import { NavPillLink } from "./nav-pill-link";

// Pílula de navegação do cabeçalho no desktop (versão B, como a do celular),
// centralizada. O Perfil fica no menu da foto, então aqui só entram os
// destinos de conteúdo. Para o visitante, só o Descobrir.
export function HeaderNav({ items }: { items: NavItem[] }) {
  return (
    <nav
      aria-label="Navegação principal"
      className="hidden rounded-full border border-border bg-nav-surface p-1 shadow-elevation-1 md:block"
    >
      <ul className="flex items-stretch">
        {items.map((item) => (
          <li key={item.href} className="flex">
            <NavPillLink item={item} icons={DESKTOP_NAV_ICONS} layout="inline" />
          </li>
        ))}
      </ul>
    </nav>
  );
}
