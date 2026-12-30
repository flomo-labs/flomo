"use client";

import Link from "next/link";
import { useState } from "react";
import { UserAvatar } from "@/components/profile/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ReportDialog,
  type ReportLabels,
} from "@/components/report/report-dialog";
import {
  CommentLikeButton,
  type CommentLikeLabels,
} from "./comment-like-button";
import { CommentMenu } from "./comment-menu";

export type CommentCardLabels = {
  // Nome mostrado quando o perfil do autor não é legível (perfil privado).
  anonymousAuthor: string;
  spoilers: string;
  // Aviso no lugar do texto de um comentário com spoiler.
  spoilerHidden: string;
  showSpoiler: string;
  hideSpoiler: string;
  edited: string;
  likes: CommentLikeLabels;
  report: ReportLabels;
  // Nome acessível do menu "···", com {name}.
  menu: string;
};

export type CommentCardData = {
  id: string;
  body: string;
  containsSpoilers: boolean;
  edited: boolean;
  likeCount: number;
  likedByMe: boolean;
  // Já formatada (`formatCommentDate`).
  date: string;
  // `null`: perfil privado que o usuário segue; o comentário vem sem autor.
  author: {
    handle: string;
    displayName: string | null;
    avatarUrl?: string | null;
  } | null;
};

// Comentário de outra pessoa: foto, nome, data e texto. Com spoiler, o texto
// fica escondido até a pessoa pedir para ver.
export function CommentCard({
  comment,
  labels,
}: {
  comment: CommentCardData;
  labels: CommentCardLabels;
}) {
  const [revealed, setRevealed] = useState(false);
  const { author } = comment;
  const name = author
    ? (author.displayName ?? `@${author.handle}`)
    : labels.anonymousAuthor;
  const hidden = comment.containsSpoilers && !revealed;
  const [reporting, setReporting] = useState(false);
  const avatar = (
    <UserAvatar
      avatarUrl={author?.avatarUrl}
      displayName={author?.displayName}
      handle={author?.handle}
      initials={author ? undefined : "?"}
    />
  );
  const nameText = <span className="font-medium break-words">{name}</span>;

  return (
    <article className="flex gap-3 py-3">
      <span className="shrink-0">{avatar}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start gap-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
            {author ? (
              <Link href={`/@${author.handle}`} className="min-w-0">
                {nameText}
              </Link>
            ) : (
              nameText
            )}
            <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{comment.date}</span>
              {comment.edited ? <span>{labels.edited}</span> : null}
              {comment.containsSpoilers ? (
                <Badge variant="secondary">{labels.spoilers}</Badge>
              ) : null}
            </span>
          </div>
          <CommentMenu
            label={labels.menu.replaceAll("{name}", () => name)}
            items={[
              {
                label: labels.report.label,
                icon: "flag",
                onSelect: () => setReporting(true),
              },
            ]}
          />
        </div>
        {hidden ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground">
              {labels.spoilerHidden}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRevealed(true)}
            >
              {labels.showSpoiler}
            </Button>
          </div>
        ) : (
          <>
            <p className="whitespace-pre-wrap break-words">{comment.body}</p>
            {comment.containsSpoilers ? (
              <div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setRevealed(false)}
                >
                  {labels.hideSpoiler}
                </Button>
              </div>
            ) : null}
          </>
        )}
        <CommentLikeButton
          commentId={comment.id}
          initial={{
            likeCount: comment.likeCount,
            likedByMe: comment.likedByMe,
          }}
          labels={labels.likes}
        />
      </div>
      <ReportDialog
        open={reporting}
        onOpenChange={setReporting}
        targetType="comment"
        targetId={comment.id}
        name={name}
        labels={labels.report}
      />
    </article>
  );
}
