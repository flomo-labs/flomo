"use client";

import { createContext, type ReactNode, useContext, useState } from "react";
import { cn } from "cn";
import { SegmentedControl } from "@/components/segmented-control";

export type TitleTab = "episodios" | "sobre" | "comentarios";

type Value = { tab: TitleTab; setTab: (tab: TitleTab) => void };

const Context = createContext<Value | null>(null);

// Abas da tela do título (#1217). Os blocos continuam onde a tela os põe: cada
// um diz em que aba aparece, e a ordem das colunas não muda.
export function TitleTabsProvider({
  initial = "episodios",
  children,
}: {
  initial?: TitleTab;
  children: ReactNode;
}) {
  const [tab, setTab] = useState<TitleTab>(initial);
  return <Context value={{ tab, setTab }}>{children}</Context>;
}

// Fora de um `TitleTabsProvider`, nulo.
export function useTitleTabs(): Value | null {
  return useContext(Context);
}

export function TitleTabsControl({
  labels,
  ariaLabel,
}: {
  // Só as abas com rótulo aparecem (filme não tem "Episódios").
  labels: Partial<Record<TitleTab, string>>;
  ariaLabel: string;
}) {
  const value = useContext(Context);
  if (!value) return null;
  return (
    <SegmentedControl
      fill
      ariaLabel={ariaLabel}
      value={value.tab}
      onChange={value.setTab}
      options={(["episodios", "sobre", "comentarios"] as const).flatMap((v) =>
        labels[v] ? [{ value: v, label: labels[v] }] : [],
      )}
    />
  );
}

// Fora de um `TitleTabsProvider` o bloco aparece sempre.
// `desktopAlways`: na coluna lateral do desktop, o bloco não depende da aba.
export function TitleTabPanel({
  tab,
  desktopAlways = false,
  className,
  children,
}: {
  tab: TitleTab;
  desktopAlways?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const value = useContext(Context);
  const hidden = value !== null && value.tab !== tab;
  return (
    <div
      className={cn(
        className,
        hidden &&
          (desktopAlways ? "hidden two-col:[&:not(:empty)]:block" : "hidden"),
      )}
    >
      {children}
    </div>
  );
}

// Na coluna lateral do desktop, o que acompanha as outras abas e some quando a
// própria aba já mostra o conteúdo na coluna principal.
export function TitleTabElsewhere({
  tab,
  className,
  children,
}: {
  tab: TitleTab;
  className?: string;
  children: ReactNode;
}) {
  const value = useContext(Context);
  if (!value || value.tab === tab) return null;
  return (
    <div className={cn("hidden two-col:block", className)}>{children}</div>
  );
}
