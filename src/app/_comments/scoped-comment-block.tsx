"use client";

import type { CommentLikes, CommentRecord } from "@/domain/comment/ports";
import type { CommentListScope } from "@/components/comments/comment-list";
import { CommentBlock } from "./comment-block";
import { useCommentLabels } from "./comment-labels-context";

// Bloco de uma temporada ou de um episódio: o mesmo `CommentBlock` do título,
// com os textos do `CommentLabelsProvider` em vez de recebê-los do servidor
// (assim cada episódio leva só o alvo e os próprios comentários).
export function ScopedCommentBlock({
  scope,
  own,
}: {
  scope: CommentListScope;
  own: (CommentRecord & CommentLikes)[];
}) {
  return <CommentBlock scope={scope} own={own} labels={useCommentLabels()} />;
}
