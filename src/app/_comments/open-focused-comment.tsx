"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useCommentsPanel } from "@/components/comments/comments-panel-context";
import type { PublicComment } from "@/domain/comment/ports";
import { FOCUS_PARAM } from "./focus-param";

// Abre o painel no comentário do link e tira o parâmetro do endereço, para o
// mesmo link voltar a abrir depois de fechado (#747).
export function OpenFocusedComment({ comment }: { comment: PublicComment }) {
  const { open } = useCommentsPanel();
  const params = useSearchParams();
  const requested = params.get(FOCUS_PARAM) === comment.id;

  useEffect(() => {
    if (!requested) return;
    open({ seasonId: comment.seasonId, focus: comment });
    const url = new URL(window.location.href);
    url.searchParams.delete(FOCUS_PARAM);
    window.history.replaceState(null, "", url);
  }, [requested, comment, open]);

  return null;
}
