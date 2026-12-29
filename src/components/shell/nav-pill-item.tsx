import Link from "next/link";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "@/components/icon";
import type { NavIcon, NavItem } from "./nav-items";

// Visual do item das pílulas (sem hook, serve também de reserva no Suspense)
// das pílulas de navegação (celular embaixo e desktop no cabeçalho).
// `stack` = ícone sobre o rótulo; `inline` = ícone ao lado do rótulo, que
// some em telas médias (fica só para leitor de tela e dica).
export function NavPillItem({
  item,
  icons,
  layout,
  active,
  ownHighlight = true,
}: {
  item: NavItem;
  active: boolean;
  // false quando um indicador deslizante desenha o fundo do item ativo.
  ownHighlight?: boolean;
  icons: Record<NavIcon, IconName>;
  layout: "stack" | "inline";
}) {
  const stack = layout === "stack";
  return (
    <Link
      href={item.href}
      // Sem pré-carregamento: cada ação refaz o das abas, e cada pedido passa
      // pelo proxy.
      prefetch={false}
      aria-current={active ? "page" : undefined}
      title={stack ? undefined : item.label}
      className={cn(
        "relative flex w-full items-center justify-center rounded-full outline-none transition-colors duration-fast focus-visible:ring-3 focus-visible:ring-ring/50",
        stack
          ? "h-12 min-w-14 flex-col gap-0.5"
          : "h-control-lg min-w-11 gap-2 px-3.5 pointer-coarse:h-touch lg:px-4",
        active
          ? cn("text-accent-text", ownHighlight && "bg-nav-active")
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
