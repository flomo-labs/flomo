import type { IconName } from "@/components/icon";
import type { NavIcon } from "./nav-items";

// Ícones das abas na navegação flutuante do celular. Descobrir usa a lupa
// porque no celular a busca não fica no topo; no desktop a aba usa texto.
export const MOBILE_NAV_ICONS: Record<NavIcon, IconName> = {
  following: "playCircle",
  discover: "search",
  library: "bookmark",
  profile: "personCircle",
};
