"use client";

import { useEffect, useSyncExternalStore } from "react";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  CONTRAST_CHANGE_EVENT,
  CONTRAST_STORAGE_KEY,
  parseContrastChoice,
  resolveHighContrast,
  SYSTEM_MORE_CONTRAST,
  type ContrastChoice,
} from "@/lib/contrast";

// Guarda a escolha quando o armazenamento não está disponível: vale até
// recarregar a página.
let fallbackChoice: ContrastChoice = null;

function readChoice(): ContrastChoice {
  try {
    return parseContrastChoice(localStorage.getItem(CONTRAST_STORAGE_KEY));
  } catch {
    return fallbackChoice;
  }
}

function read(): boolean {
  return resolveHighContrast(
    readChoice(),
    matchMedia(SYSTEM_MORE_CONTRAST).matches,
  );
}

function subscribe(onChange: () => void) {
  const query = matchMedia(SYSTEM_MORE_CONTRAST);
  query.addEventListener("change", onChange);
  window.addEventListener("storage", onChange);
  window.addEventListener(CONTRAST_CHANGE_EVENT, onChange);
  return () => {
    query.removeEventListener("change", onChange);
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CONTRAST_CHANGE_EVENT, onChange);
  };
}

// Interruptor do alto contraste (Configurações > Aparência): grava no aparelho
// e aplica na hora em <html data-contrast="high">.
export function ContrastControl({
  label,
  hint,
}: {
  label: string;
  hint: string;
}) {
  const on = useSyncExternalStore(subscribe, read, () => false);

  useEffect(() => {
    // `read` de novo: na hidratação `on` ainda é o valor do servidor.
    if (read()) document.documentElement.setAttribute("data-contrast", "high");
    else document.documentElement.removeAttribute("data-contrast");
  }, [on]);

  function choose(checked: boolean) {
    const choice = checked ? "on" : "off";
    try {
      localStorage.setItem(CONTRAST_STORAGE_KEY, choice);
    } catch {
      fallbackChoice = choice;
    }
    window.dispatchEvent(new Event(CONTRAST_CHANGE_EVENT));
  }

  return (
    <SettingsRows>
      <SettingsRow className="flex-nowrap">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Label htmlFor="alto-contraste" className="font-medium">
            {label}
          </Label>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
        <Switch id="alto-contraste" checked={on} onCheckedChange={choose} />
      </SettingsRow>
    </SettingsRows>
  );
}
