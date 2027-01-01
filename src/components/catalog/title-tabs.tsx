"use client";

import { createContext, type ReactNode, useContext, useState } from "react";
import { cn } from "cn";
import { SegmentedControl } from "@/components/segmented-control";

export type TitleTab = "episodios" | "sobre" | "comentarios";

type Value = { tab: TitleTab; setTab: (tab: TitleTab) => void };

const Context = createContext<Value | null>(null);

// Abas da tela da série (#1217). Os blocos continuam onde a tela os põe: cada
// um diz em que aba aparece, e a ordem das colunas não muda.
export function TitleTabsProvider({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<TitleTab>("episodios");
  return <Context value={{ tab, setTab }}>{children}</Context>;
}

export function TitleTabsControl({
  labels,
  ariaLabel,
}: {
  labels: Record<TitleTab, string>;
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
      options={(["episodios", "sobre", "comentarios"] as const).map((v) => ({
        value: v,
        label: labels[v],
      }))}
    />
  );
}

// Fora de um `TitleTabsProvider` (filme) o bloco aparece sempre.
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
        hidden && (desktopAlways ? "hidden two-col:block" : "hidden"),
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
