import { DESKTOP_NAV_ICONS } from "./nav-icons";
import type { NavItem } from "./nav-items";
import { NavPillItem } from "./nav-pill-item";
import { NavPillLink } from "./nav-pill-link";

// Pílula de navegação do cabeçalho no desktop (versão B, como a do celular),
// centralizada. O Perfil fica no menu da foto, então aqui só entram os
// destinos de conteúdo. Para o visitante, só o Descobrir.
const PILL_CLASS =
  "hidden rounded-full border border-border bg-nav-surface p-1 shadow-elevation-1 md:backdrop-blur-md md:pointer-events-auto md:block";

export function HeaderNav({ items }: { items: NavItem[] }) {
  return (
    <nav aria-label="Navegação principal" className={PILL_CLASS}>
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

// Reserva enquanto a sessão não foi lida: só o Descobrir, que todos têm, sem
// o hook do caminho atual (ele não pode ficar fora de um Suspense).
export function HeaderNavFallback({ item }: { item: NavItem }) {
  return (
    <nav aria-label="Navegação principal" className={PILL_CLASS}>
      <ul className="flex items-stretch">
        <li className="flex">
          <NavPillItem
            item={item}
            icons={DESKTOP_NAV_ICONS}
            layout="inline"
            active={false}
          />
        </li>
      </ul>
    </nav>
  );
}
