// Tema da interface (#462): Claro, Escuro ou Automático (segue o sistema).
// Funções puras e a constante da chave de armazenamento; quem toca no DOM está
// em `components/theme/`. A escolha fica no aparelho (localStorage); guardá-la
// na conta exigiria uma migration e fica para outra issue.

export const THEME_PREFERENCES = ["auto", "light", "dark"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const DEFAULT_THEME_PREFERENCE: ThemePreference = "auto";
export const THEME_STORAGE_KEY = "flomo-theme";
// Disparado na mesma aba quando a escolha muda (o evento `storage` só chega
// nas outras abas).
export const THEME_CHANGE_EVENT = "flomo-theme-change";

export function parseThemePreference(value: unknown): ThemePreference {
  return THEME_PREFERENCES.find((p) => p === value) ?? DEFAULT_THEME_PREFERENCE;
}

// Escuro quando escolhido, ou no Automático quando o sistema está no escuro.
export function resolveIsDark(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): boolean {
  if (preference === "auto") return systemPrefersDark;
  return preference === "dark";
}

// Script que roda no <head>, antes da primeira pintura, para a página não
// piscar no tema errado. Mesma regra de `resolveIsDark`, em JavaScript puro.
// O `try` cobre armazenamento indisponível (modo privado, política do
// navegador): nesse caso vale o Automático.
// A chave vai escrita no texto (sem montar código a partir de valores): o teste
// confere que é a mesma de `THEME_STORAGE_KEY`.
export const THEME_INIT_SCRIPT =
  '(function(){var d=false;try{var p=localStorage.getItem("flomo-theme");d=p==="dark"||(p!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches)}catch(e){}document.documentElement.classList.toggle("dark",d)})()';
