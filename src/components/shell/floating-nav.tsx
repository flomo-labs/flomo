"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/icon";
import { MOBILE_NAV_ICONS } from "./nav-icons";
import { isNavItemActive, type NavItem } from "./nav-items";

// Pílula flutuante do celular (versão B: translúcida, sem desfoque), só para
// quem está logado. `data-bottom-nav` faz o globals.css reservar o espaço dela
// no fim da página. A pílula do topo no desktop é outra entrega (#548).
export function FloatingNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Navegação principal"
      data-bottom-nav
      className="fixed left-[max(0.75rem,env(safe-area-inset-left))] right-[max(0.75rem,env(safe-area-inset-right))] bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-nav mx-auto max-w-md rounded-full border border-border bg-nav-surface p-1 shadow-elevation-1 md:hidden"
    >
      <ul className="flex items-stretch">
        {items.map((item) => {
          const active = isNavItemActive(item, pathname);
          return (
            <li key={item.href} className="flex flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-12 w-full min-w-14 flex-col items-center justify-center gap-0.5 rounded-full outline-none transition-colors duration-fast focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "bg-surface-raised text-accent-text"
                    : "text-muted-foreground",
                )}
              >
                <Icon
                  name={MOBILE_NAV_ICONS[item.icon]}
                  filled={active}
                  className="size-6"
                />
                <span
                  className={cn(
                    "text-nav-label",
                    active ? "font-semibold" : "font-medium",
                  )}
                >
                  {item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
