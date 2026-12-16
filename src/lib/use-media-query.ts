import { useSyncExternalStore } from "react";

// Segue uma media query do navegador. No servidor e na hidratação devolve
// `false` (celular primeiro), então só use para escolher entre containers que
// começam fechados.
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
