"use client";

import { useSyncExternalStore } from "react";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
  label,
  hint,
}: {
  label: string;
  hint: string;
}) {
  const on = useSyncExternalStore(subscribe, read, () => false);

  function choose(checked: boolean) {
    document.documentElement.toggleAttribute("data-nav-glass", checked);
    try {
      localStorage.setItem(NAV_GLASS_STORAGE_KEY, checked ? "on" : "off");
    } catch {
      fallbackOn = checked;
    }
    window.dispatchEvent(new Event(NAV_GLASS_CHANGE_EVENT));
  }

  return (
    <SettingsRows>
      <SettingsRow className="flex-nowrap">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Label htmlFor="vidro-na-navegacao" className="font-medium">
            {label}
          </Label>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
        <Switch id="vidro-na-navegacao" checked={on} onCheckedChange={choose} />
      </SettingsRow>
    </SettingsRows>
  );
}
