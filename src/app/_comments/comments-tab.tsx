"use client";

import { useState } from "react";
import { useTitleTabs } from "@/components/catalog/title-tabs";
import { useCommentsTarget } from "@/components/comments/comments-target-context";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CommentLikes, CommentRecord } from "@/domain/comment/ports";
import { CommentBlock } from "./comment-block";
import type { CommentAuthorAvatar } from "./comment-item";
import type { CommentLabels } from "./labels";

export type CommentsTabScope = {
  seasonId: string | null;
  // "Série", "Temporada 2".
  name: string;
  countLabel: string;
  // Temporada com episódio lançado por ver: os comentários pedem confirmação.
  unfinished: { title: string } | null;
};

export type CommentsTabLabels = {
  title: string;
  scope: string;
  unfinishedHint: string;
  reveal: string;
};

const SERIES = "series";

// Aba Comentários da tela do título: os do filme ou os da série e de cada
// temporada, escolhidos no seletor. Os de episódio ficam na página do episódio.
export function CommentsTab({
  titleId,
  scopes,
  own,
  me,
  labels,
  commentLabels,
}: {
  titleId: string;
  // O primeiro é o do título; filme só tem ele (sem seletor).
  scopes: CommentsTabScope[];
  own: (CommentRecord & CommentLikes)[];
  me: CommentAuthorAvatar;
  labels: CommentsTabLabels;
  commentLabels: CommentLabels;
}) {
  const { target, select } = useCommentsTarget();
  const active = useTitleTabs()?.tab === "comentarios";
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());
  // Só busca os comentários quando a aba abre pela primeira vez. Depois ela
  // fica montada, para não perder o texto escrito ao trocar de aba.
  const [opened, setOpened] = useState(false);
  if (active && !opened) setOpened(true);
  if (!opened) return null;

  const scope = scopes.find((s) => s.seasonId === target.seasonId) ?? scopes[0];
  const { seasonId } = scope;
  const locked = scope.unfinished !== null && !revealed.has(seasonId ?? SERIES);

  return (
    <section aria-label={labels.title} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        {scopes.length > 1 ? (
          <Select
            value={seasonId ?? SERIES}
            items={scopes.map((s) => ({
              value: s.seasonId ?? SERIES,
              label: s.name,
            }))}
            onValueChange={(next) => {
              if (next) select(next === SERIES ? null : String(next));
            }}
          >
            <SelectTrigger aria-label={labels.scope}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {scopes.map((s) => (
                <SelectItem
                  key={s.seasonId ?? SERIES}
                  value={s.seasonId ?? SERIES}
                >
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <span className="text-sm text-muted-foreground">
          {scope.countLabel}
        </span>
      </div>
      {locked ? (
        <EmptyState
          title={scope.unfinished!.title}
          description={labels.unfinishedHint}
          action={
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                setRevealed(new Set(revealed).add(seasonId ?? SERIES))
              }
            >
              {labels.reveal}
            </Button>
          }
        />
      ) : (
        <Card>
          <CommentBlock
            key={seasonId ?? SERIES}
            scope={{ titleId, seasonId: seasonId ?? undefined }}
            own={own.filter(
              (c) => c.seasonId === seasonId && c.episodeId === null,
            )}
            me={me}
            focus={
              target.focus?.seasonId === seasonId ? target.focus : undefined
            }
            labels={commentLabels}
          />
        </Card>
      )}
    </section>
  );
}
