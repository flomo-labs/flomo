// Teste do vidro na navegação (#549, versão A): desfoque nas pílulas também no
// celular, ligado só neste aparelho (localStorage), desligado por padrão. No
// desktop o vidro já existe e não depende desta escolha. Quem toca no DOM está
// em `components/theme/`.

export const NAV_GLASS_STORAGE_KEY = "flomo-nav-glass";
export const NAV_GLASS_CHANGE_EVENT = "flomo-nav-glass-change";

export function parseNavGlass(value: unknown): boolean {
  return value === "on";
}

// Roda no <head> antes da primeira pintura: marca <html data-nav-glass>. A
// chave vai escrita no texto, como em THEME_INIT_SCRIPT (o teste confere).
export const NAV_GLASS_INIT_SCRIPT =
  '(function(){try{if(localStorage.getItem("flomo-nav-glass")==="on")document.documentElement.setAttribute("data-nav-glass","")}catch(e){}})()';
