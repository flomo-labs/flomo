"use client";

import { useEffect, useSyncExternalStore } from "react";
import { SegmentedControl } from "@/components/segmented-control";
import {
  DEFAULT_THEME_PREFERENCE,
  parseThemePreference,
  resolveIsDark,
  THEME_CHANGE_EVENT,
  THEME_PREFERENCES,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "@/lib/theme";

const SYSTEM_DARK = "(prefers-color-scheme: dark)";

// Guarda a escolha quando o armazenamento não está disponível (modo privado,
// política do navegador): vale até recarregar a página.
let fallbackPreference: ThemePreference | null = null;

function readPreference(): ThemePreference {
  try {
    return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return fallbackPreference ?? DEFAULT_THEME_PREFERENCE;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
  };
}

function applyTheme(preference: ThemePreference) {
  const dark = resolveIsDark(preference, matchMedia(SYSTEM_DARK).matches);
  document.documentElement.classList.toggle("dark", dark);
}

// Escolha Claro / Escuro / Automático (Configurações > Aparência). Grava no
// aparelho e aplica na hora; no Automático acompanha o sistema enquanto a
// página está aberta.
export function ThemeControl({
  ariaLabel,
  labels,
}: {
  ariaLabel: string;
  labels: Record<ThemePreference, string>;
}) {
  const preference = useSyncExternalStore(
    subscribe,
    readPreference,
    () => DEFAULT_THEME_PREFERENCE,
  );

  useEffect(() => {
    applyTheme(preference);
    if (preference !== "auto") return;
    const query = matchMedia(SYSTEM_DARK);
    const onSystemChange = () => applyTheme("auto");
    query.addEventListener("change", onSystemChange);
    return () => query.removeEventListener("change", onSystemChange);
  }, [preference]);

  function choose(next: ThemePreference) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      fallbackPreference = next;
    }
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }

  return (
    <SegmentedControl
      value={preference}
      onChange={choose}
      ariaLabel={ariaLabel}
      options={THEME_PREFERENCES.map((p) => ({ value: p, label: labels[p] }))}
    />
  );
}
