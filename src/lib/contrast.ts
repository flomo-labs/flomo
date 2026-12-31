// Alto contraste (#791): interruptor em Configurações > Aparência, guardado no
// aparelho e independente do tema. Sem escolha salva, segue o "aumentar
// contraste" do sistema. Quem toca no DOM está em `components/theme/`.

export const CONTRAST_STORAGE_KEY = "flomo-contrast";
export const CONTRAST_CHANGE_EVENT = "flomo-contrast-change";
export const SYSTEM_MORE_CONTRAST = "(prefers-contrast: more)";

export type ContrastChoice = "on" | "off" | null;

export function parseContrastChoice(value: unknown): ContrastChoice {
  return value === "on" || value === "off" ? value : null;
}

export function resolveHighContrast(
  choice: ContrastChoice,
  systemPrefersMore: boolean,
): boolean {
  return choice === null ? systemPrefersMore : choice === "on";
}

// Roda no <head> antes da primeira pintura: marca <html data-contrast="high">.
// Mesma regra de `resolveHighContrast`; a chave vai escrita no texto, como em
// THEME_INIT_SCRIPT (o teste confere).
export const CONTRAST_INIT_SCRIPT =
  '(function(){var h=false;try{var p=localStorage.getItem("flomo-contrast");h=p==="on"||(p!=="off"&&window.matchMedia("(prefers-contrast: more)").matches)}catch(e){}if(h)document.documentElement.setAttribute("data-contrast","high")})()';
