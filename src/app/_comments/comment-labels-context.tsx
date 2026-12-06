"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { CommentLabels } from "./labels";

const CommentLabelsContext = createContext<CommentLabels | null>(null);

// Textos do bloco de comentários, enviados uma vez para todas as temporadas e
// episódios da página. Passados como prop a cada `ScopedComments`, iam
// repetidos no HTML uma vez por episódio (centenas de vezes numa série longa).
export function CommentLabelsProvider({
  labels,
  children,
}: {
  labels: CommentLabels;
  children: ReactNode;
}) {
  return (
    <CommentLabelsContext.Provider value={labels}>
      {children}
    </CommentLabelsContext.Provider>
  );
}

export function useCommentLabels(): CommentLabels {
  const labels = useContext(CommentLabelsContext);
  if (!labels) {
    throw new Error(
      "Comentários de temporada e episódio precisam de um CommentLabelsProvider acima.",
    );
  }
  return labels;
}
