"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/icon";
import { isNavItemActive, type NavIcon, type NavItem } from "./nav-items";

// Item das pílulas de navegação (celular embaixo e desktop no cabeçalho).
// `stack` = ícone sobre o rótulo; `inline` = ícone ao lado do rótulo, que
// some em telas médias (fica só para leitor de tela e dica).
export function NavPillLink({
  item,
  icons,
  layout,
}: {
  item: NavItem;
  icons: Record<NavIcon, IconName>;
  layout: "stack" | "inline";
}) {
  const active = isNavItemActive(item, usePathname());
  const stack = layout === "stack";
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={stack ? undefined : item.label}
      className={cn(
        "flex w-full items-center justify-center rounded-full outline-none transition-colors duration-fast focus-visible:ring-3 focus-visible:ring-ring/50",
        stack
          ? "h-12 min-w-14 flex-col gap-0.5"
          : "h-control-lg min-w-11 gap-2 px-3.5 pointer-coarse:h-touch lg:px-4",
        active
          ? "bg-surface-raised text-accent-text"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      <Icon
        name={icons[item.icon]}
        filled={active}
        className={stack ? "size-6" : "size-5"}
      />
      <span
        className={cn(
          stack ? "text-nav-label" : "sr-only text-sm lg:not-sr-only",
          active ? "font-semibold" : "font-medium",
        )}
      >
        {item.label}
      </span>
    </Link>
  );
}
