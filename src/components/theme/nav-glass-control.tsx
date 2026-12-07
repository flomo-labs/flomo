"use client";

import { useSyncExternalStore } from "react";
import { SegmentedControl } from "@/components/segmented-control";
import {
  NAV_GLASS_CHANGE_EVENT,
  NAV_GLASS_STORAGE_KEY,
  parseNavGlass,
} from "@/lib/nav-glass";

// Guarda a escolha quando o armazenamento não está disponível: vale até
// recarregar a página.
let fallbackOn = false;

function read(): boolean {
  try {
    return parseNavGlass(localStorage.getItem(NAV_GLASS_STORAGE_KEY));
  } catch {
    return fallbackOn;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(NAV_GLASS_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(NAV_GLASS_CHANGE_EVENT, onChange);
  };
}

// Interruptor do vidro na navegação do celular (Configurações > Aparência):
// grava no aparelho e aplica na hora em <html data-nav-glass>.
export function NavGlassControl({
  ariaLabel,
  labels,
}: {
  ariaLabel: string;
  labels: { off: string; on: string };
}) {
  const on = useSyncExternalStore(subscribe, read, () => false);

  function choose(next: "on" | "off") {
    document.documentElement.toggleAttribute("data-nav-glass", next === "on");
    try {
      localStorage.setItem(NAV_GLASS_STORAGE_KEY, next);
    } catch {
      fallbackOn = next === "on";
    }
    window.dispatchEvent(new Event(NAV_GLASS_CHANGE_EVENT));
  }

  return (
    <SegmentedControl
      value={on ? "on" : "off"}
      onChange={choose}
      ariaLabel={ariaLabel}
      options={[
        { value: "off", label: labels.off },
        { value: "on", label: labels.on },
      ]}
    />
  );
}
