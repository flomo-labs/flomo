"use client";

import { usePathname } from "next/navigation";
import type { IconName } from "@/components/icon";
import { isNavItemActive, type NavIcon, type NavItem } from "./nav-items";
import { NavPillItem } from "./nav-pill-item";

// Item das pílulas de navegação que sabe qual é a tela atual.
export function NavPillLink({
  item,
  icons,
  layout,
  ownHighlight,
}: {
  item: NavItem;
  icons: Record<NavIcon, IconName>;
  layout: "stack" | "inline";
  ownHighlight?: boolean;
}) {
  const active = isNavItemActive(item, usePathname());
  return (
    <NavPillItem item={item} icons={icons} layout={layout} active={active}
      ownHighlight={ownHighlight}
    />
  );
}
