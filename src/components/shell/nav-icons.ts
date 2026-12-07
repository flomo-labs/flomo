import type { IconName } from "@/components/icon";
import type { NavIcon } from "./nav-items";

// Ícones das abas na navegação flutuante do celular. Descobrir usa a lupa
// porque no celular a busca não fica no topo.
export const MOBILE_NAV_ICONS: Record<NavIcon, IconName> = {
  following: "playCircle",
  discover: "search",
  library: "bookmark",
  profile: "personCircle",
};

// No desktop a busca fica sempre visível no cabeçalho, então Descobrir usa a
// bússola.
export const DESKTOP_NAV_ICONS: Record<NavIcon, IconName> = {
  ...MOBILE_NAV_ICONS,
  discover: "compass",
};
