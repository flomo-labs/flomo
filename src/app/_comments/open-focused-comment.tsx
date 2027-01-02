"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useCommentsTarget } from "@/components/comments/comments-target-context";
import type { PublicComment } from "@/domain/comment/ports";
import { FOCUS_PARAM } from "./focus-param";

// Abre a aba Comentários no comentário do link e tira o parâmetro do endereço, para o
// mesmo link voltar a funcionar depois (#747).
export function OpenFocusedComment({ comment }: { comment: PublicComment }) {
  const { open } = useCommentsTarget();
  const params = useSearchParams();
  const requested = params.get(FOCUS_PARAM) === comment.id;

  useEffect(() => {
    if (!requested) return;
    open({ seasonId: comment.seasonId, focus: comment });
    const url = new URL(window.location.href);
    url.searchParams.delete(FOCUS_PARAM);
    window.history.replaceState(null, "", url);
    // `open` é recriada a cada render do provider: só o pedido do link dispara.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requested, comment]);

  return null;
}
