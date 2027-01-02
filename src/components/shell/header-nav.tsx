import { NAV_ICONS } from "./nav-icons";
import type { NavItem } from "./nav-items";
import { NavPillItem } from "./nav-pill-item";
import { HeaderNavItems } from "./header-nav-items";

// Pílula de navegação do cabeçalho no desktop (versão B, como a do celular),
// centralizada. O Perfil fica no menu da foto, então aqui só entram os
// destinos de conteúdo. Para o visitante, só o Descobrir.
const PILL_CLASS =
  "hidden rounded-full border border-border nav-glass bg-nav-surface p-1 shadow-elevation-1 md:backdrop-blur-md md:pointer-events-auto md:block";

export function HeaderNav({ items }: { items: NavItem[] }) {
  return (
    <nav aria-label="Navegação principal" className={PILL_CLASS}>
      <HeaderNavItems items={items} />
    </nav>
  );
}

// Reserva enquanto a sessão não foi lida, sem o hook do caminho atual (ele não
// pode ficar fora de um Suspense). Os itens de quem está logado só aparecem
// com `data-signed-in` no <html> (`lib/session-hint`), para o menu não mudar
// de tamanho quando a sessão chega.
export function HeaderNavFallback({
  items,
  signedOutHref,
}: {
  items: NavItem[];
  // Destino que o visitante também vê.
  signedOutHref: string;
}) {
  return (
    <nav aria-label="Navegação principal" className={PILL_CLASS}>
      <ul className="flex items-stretch">
        {items.map((item) => (
          <li
            key={item.href}
            className={
              item.href === signedOutHref
                ? "flex"
                : "hidden [[data-signed-in]_&]:flex"
            }
          >
            <NavPillItem
              item={item}
              icons={NAV_ICONS}
              layout="inline"
              active={false}
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}
