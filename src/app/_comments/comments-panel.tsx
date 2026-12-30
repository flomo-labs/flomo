"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useEffect, useState } from "react";
import { useCommentsPanel } from "@/components/comments/comments-panel-context";
import { EmptyState } from "@/components/empty-state";
import {
  claimSidePanel,
  SidePanel,
  useIsDesktop,
} from "@/components/side-panel";
import { Button } from "@/components/ui/button";
import {
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CommentLikes, CommentRecord } from "@/domain/comment/ports";
import { CommentThread } from "./comment-block";
import { CommentForm } from "./comment-form";
import type { CommentAuthorAvatar } from "./comment-item";
import type { CommentLabels } from "./labels";

export type CommentsPanelScope = {
  seasonId: string | null;
  // "Série", "Temporada 2".
  name: string;
  countLabel: string;
  // Temporada com episódio lançado por ver: os comentários pedem confirmação.
  unfinished: { title: string } | null;
};

export type CommentsPanelLabels = {
  title: string;
  close: string;
  scope: string;
  unfinishedHint: string;
  reveal: string;
};

const SERIES = "series";

// Painel dos comentários do título e das temporadas (#1166): no desktop, ao
// lado da página (no lugar da atividade); no celular, folha com altura
// ajustável. Os de episódio ficam na página do episódio.
export function CommentsPanel({
  titleId,
  scopes,
  own,
  me,
  labels,
  commentLabels,
}: {
  titleId: string;
  // O primeiro é o do título; filme só tem ele (sem seletor).
  scopes: CommentsPanelScope[];
  own: (CommentRecord & CommentLikes)[];
  me: CommentAuthorAvatar;
  labels: CommentsPanelLabels;
  commentLabels: CommentLabels;
}) {
  const panel = useCommentsPanel();
  const desktop = useIsDesktop();
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());
  const open = panel.target !== null;
  const { close } = panel;

  useEffect(() => {
    if (open && desktop) return claimSidePanel(close);
  }, [open, desktop, close]);

  if (!panel.target) return null;
  const scope =
    scopes.find((s) => s.seasonId === panel.target?.seasonId) ?? scopes[0];
  const { seasonId } = scope;
  const target = { titleId, seasonId: seasonId ?? undefined };
  const locked = scope.unfinished !== null && !revealed.has(seasonId ?? SERIES);

  const toolbar = (
    <div className="flex flex-wrap items-center gap-3">
      {scopes.length > 1 ? (
        <Select
          value={seasonId ?? SERIES}
          items={scopes.map((s) => ({
            value: s.seasonId ?? SERIES,
            label: s.name,
          }))}
          onValueChange={(next) => {
            if (next) {
              panel.open({ seasonId: next === SERIES ? null : String(next) });
            }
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
      <span className="text-sm text-muted-foreground">{scope.countLabel}</span>
    </div>
  );
  const body = locked ? (
    <EmptyState
      title={scope.unfinished!.title}
      description={labels.unfinishedHint}
      action={
        <Button
          type="button"
          variant="secondary"
          onClick={() => setRevealed(new Set(revealed).add(seasonId ?? SERIES))}
        >
          {labels.reveal}
        </Button>
      }
    />
  ) : (
    <CommentThread
      key={seasonId ?? SERIES}
      scope={target}
      own={own.filter((c) => c.seasonId === seasonId && c.episodeId === null)}
      me={me}
      focus={
        panel.target.focus?.seasonId === seasonId
          ? panel.target.focus
          : undefined
      }
      labels={commentLabels}
    />
  );
  const form = (
    <CommentForm
      key={seasonId ?? SERIES}
      target={target}
      labels={commentLabels.form}
    />
  );

  if (desktop) {
    return (
      <SidePanel
        title={labels.title}
        closeLabel={labels.close}
        onClose={close}
        toolbar={toolbar}
        footer={form}
      >
        {body}
      </SidePanel>
    );
  }
  return (
    <DialogPrimitive.Root open onOpenChange={(next) => !next && close()}>
      <DialogContent resizable showCloseButton={false}>
        <DialogHeader closeLabel={labels.close}>
          <DialogTitle className="text-section-title">
            {labels.title}
          </DialogTitle>
          {toolbar}
        </DialogHeader>
        <DialogBody>{body}</DialogBody>
        <DialogFooter className="block">{form}</DialogFooter>
      </DialogContent>
    </DialogPrimitive.Root>
  );
}
