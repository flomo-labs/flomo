import type { IconName } from "@/components/icon";
import type { NavIcon } from "./nav-items";

// Ícones das abas, iguais no celular (navegação flutuante) e no desktop
// (pílula do cabeçalho). Descobrir usa a bússola em ambos: a busca tem a lupa
// própria no cabeçalho (#601).
export const NAV_ICONS: Record<NavIcon, IconName> = {
  following: "playCircle",
  discover: "compass",
  library: "bookmark",
  profile: "personCircle",
};
