import type { CommentPage } from "@/domain/comment/comments";
import type {
  CommentLikes,
  CommentRecord,
  PublicComment,
} from "@/domain/comment/ports";
import { CommentHighlight } from "@/components/comments/comment-highlight";
import {
  CommentList,
  type CommentListScope,
} from "@/components/comments/comment-list";
import { formatCommentDate } from "@/lib/format-comment-date";
import { CommentForm } from "./comment-form";
import { CommentItem, type CommentAuthorAvatar } from "./comment-item";
import type { CommentLabels } from "./labels";

// Comentários de um alvo (título, temporada ou episódio): os do próprio
// usuário e, abaixo, os de outras pessoas.
export function CommentThread({
  scope,
  own,
  me,
  initial,
  focus,
  labels,
}: {
  scope: CommentListScope;
  own: (CommentRecord & CommentLikes)[];
  me: CommentAuthorAvatar;
  initial?: CommentPage;
  // Comentário a destacar: entre os próprios ou no topo dos outros.
  focus?: PublicComment;
  labels: CommentLabels;
}) {
  const mine = own.some((comment) => comment.id === focus?.id);
  return (
    <div className="flex flex-col">
      {own.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border border-b border-border">
          {own.map((comment) => {
            const item = (
              <CommentItem
                comment={{
                  id: comment.id,
                  body: comment.body,
                  containsSpoilers: comment.containsSpoilers,
                  edited: comment.updatedAt > comment.createdAt,
                  likeCount: comment.likeCount,
                  likedByMe: comment.likedByMe,
                }}
                date={formatCommentDate(comment.createdAt)}
                moderated={comment.moderationStatus !== "published"}
                me={me}
                labels={labels.item}
              />
            );
            return (
              <li key={comment.id}>
                {comment.id === focus?.id ? (
                  <CommentHighlight>{item}</CommentHighlight>
                ) : (
                  item
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
      <CommentList
        scope={scope}
        initial={initial}
        focus={mine ? undefined : focus}
        hideEmpty={own.length > 0}
        labels={labels.list}
      />
    </div>
  );
}

// Formulário acima dos comentários (página do episódio). No painel, o
// formulário fica fixo na base (`CommentsPanel`).
export function CommentBlock(
  props: React.ComponentProps<typeof CommentThread>,
) {
  return (
    <div className="flex flex-col gap-3">
      <CommentForm target={props.scope} labels={props.labels.form} />
      <CommentThread {...props} />
    </div>
  );
}
