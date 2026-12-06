"use client";

import { useRef } from "react";
import { useServerInsertedHTML } from "next/navigation";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

// Aplica o tema salvo antes da primeira pintura (sem piscar). Entra no HTML do
// servidor por `useServerInsertedHTML`, que evita o aviso do React sobre
// <script> e roda uma vez só: a classe em <html> persiste nas navegações.
export function ThemeScript() {
  const inserted = useRef(false);
  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />;
  });
  return null;
}
