"use client";

import { useRef } from "react";
import { useServerInsertedHTML } from "next/navigation";
import { CONTRAST_INIT_SCRIPT } from "@/lib/contrast";
import { NAV_GLASS_INIT_SCRIPT } from "@/lib/nav-glass";
import { SESSION_HINT_INIT_SCRIPT } from "@/lib/session-hint";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

// Aplica o tema salvo antes da primeira pintura (sem piscar). Entra no HTML do
// servidor por `useServerInsertedHTML`, que evita o aviso do React sobre
// <script> e roda uma vez só: a classe em <html> persiste nas navegações.
export function ThemeScript() {
  const inserted = useRef(false);
  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return (
      <>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: NAV_GLASS_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: CONTRAST_INIT_SCRIPT }} />
        <script
          dangerouslySetInnerHTML={{ __html: SESSION_HINT_INIT_SCRIPT }}
        />
      </>
    );
  });
  return null;
}
