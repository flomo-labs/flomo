"use client";

import { useSyncExternalStore } from "react";

// "Já dispensou?" guardado só no navegador (localStorage), por item, sem conta
// (mesmo padrão do selo do roadmap). Se o armazenamento falhar (aba anônima,
// dados bloqueados), o item volta a cada visita: um aviso de privacidade não
// deve sumir sem a pessoa ter visto. Na mesma página, o que foi dispensado
// fica também em memória.
const keyOf = (id: string) => `flomo:aviso-dispensado:${id}`;
const EVENT = "flomo:aviso-dispensado";
const inMemory = new Set<string>();

function isDismissed(id: string): boolean {
  if (inMemory.has(id)) return true;
  try {
    return window.localStorage.getItem(keyOf(id)) !== null;
  } catch {
    return false;
  }
}

export function dismiss(id: string) {
  inMemory.add(id);
  try {
    window.localStorage.setItem(keyOf(id), "1");
  } catch {
    // Sem armazenamento: o item só some até a página recarregar.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// O primeiro item ainda não dispensado. O servidor não sabe o que o navegador
// guardou, então é nulo até a página hidratar e nada pisca em quem já
// dispensou.
export function useFirstOpen(ids: readonly string[]): string | null {
  return useSyncExternalStore(
    subscribe,
    () => ids.find((id) => !isDismissed(id)) ?? null,
    () => null,
  );
}
