"use client";

import type { PublicComment } from "@/domain/comment/ports";
import { createContext, type ReactNode, useContext, useState } from "react";

// Alvo aberto no painel de comentários: a série (ou o filme), com `seasonId`
// nulo, ou uma temporada.
export type CommentsPanelTarget = {
  seasonId: string | null;
  // Comentário a destacar, quando o painel abre por um link.
  focus?: PublicComment;
};

type Value = {
  target: CommentsPanelTarget | null;
  open: (target: CommentsPanelTarget) => void;
  close: () => void;
};

const Context = createContext<Value | null>(null);

// Só o estado de aberto/fechado: a prévia e o botão de cada temporada abrem o
// painel, que é montado à parte com os próprios dados.
export function CommentsPanelProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<CommentsPanelTarget | null>(null);
  return (
    <Context value={{ target, open: setTarget, close: () => setTarget(null) }}>
      {children}
    </Context>
  );
}

export function useCommentsPanel(): Value {
  const value = useContext(Context);
  if (!value) {
    throw new Error("Falta o CommentsPanelProvider acima.");
  }
  return value;
}
