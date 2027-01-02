"use client";

import { useTitleTabs } from "@/components/catalog/title-tabs";
import type { PublicComment } from "@/domain/comment/ports";
import { createContext, type ReactNode, useContext, useState } from "react";

// Alvo dos comentários na aba: a série (ou o filme), com `seasonId` nulo, ou
// uma temporada.
export type CommentsTarget = {
  seasonId: string | null;
  // Comentário a destacar, quando a aba abre por um link.
  focus?: PublicComment;
};

type Value = {
  target: CommentsTarget;
  // Escolhe o alvo e leva até a aba Comentários.
  open: (target: CommentsTarget) => void;
  // Só troca o alvo (seletor da própria aba).
  select: (seasonId: string | null) => void;
};

const Context = createContext<Value | null>(null);

// Id do seletor de abas, para onde a tela rola ao abrir os comentários de longe
// (balão de uma temporada, link da atividade).
export const TITLE_TABS_ID = "abas-do-titulo";

export function CommentsTargetProvider({ children }: { children: ReactNode }) {
  const tabs = useTitleTabs();
  const [target, setTarget] = useState<CommentsTarget>({ seasonId: null });
  const open = (next: CommentsTarget) => {
    setTarget(next);
    tabs?.setTab("comentarios");
    requestAnimationFrame(() =>
      document.getElementById(TITLE_TABS_ID)?.scrollIntoView?.(),
    );
  };
  return (
    <Context
      value={{ target, open, select: (seasonId) => setTarget({ seasonId }) }}
    >
      {children}
    </Context>
  );
}

export function useCommentsTarget(): Value {
  const value = useContext(Context);
  if (!value) {
    throw new Error("Falta o CommentsTargetProvider acima.");
  }
  return value;
}
