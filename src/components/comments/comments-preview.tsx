"use client";

import { SectionHeader } from "@/components/section-header";
import { Icon } from "@/components/icon";
import { UserAvatar } from "@/components/profile/user-avatar";
import { Card } from "@/components/ui/card";
import { useCommentsPanel } from "./comments-panel-context";

export type CommentPreviewItem = {
  id: string;
  body: string;
  date: string;
  name: string;
  handle: string | null;
  displayName: string | null;
  avatarUrl: string | null;
};

// Prévia dos comentários na tela do filme (#1217): o título e "Ver todos" fora
// do cartão, e nele o comentário mais recente. A seção inteira abre o painel.
export function CommentsPreview({
  total,
  items,
  labels,
}: {
  total: number;
  items: CommentPreviewItem[];
  labels: { title: string; seeAll: string; openAll: string };
}) {
  const panel = useCommentsPanel();
  const latest = items[0];
  return (
    <section
      aria-labelledby="comentarios"
      className="relative flex flex-col gap-2"
    >
      <div className="flex min-h-touch items-center justify-between gap-3">
        <SectionHeader
          id="comentarios"
          title={
            <>
              {labels.title}{" "}
              <span className="font-normal text-muted-foreground">{total}</span>
            </>
          }
        />
        <button
          type="button"
          aria-label={labels.openAll}
          onClick={() => panel.open({ seasonId: null })}
          className="flex shrink-0 cursor-pointer items-center gap-1 text-sm font-semibold text-accent-text outline-none before:absolute before:inset-0 before:rounded-card focus-visible:before:ring-3 focus-visible:before:ring-ring/50"
        >
          {labels.seeAll}
          <Icon name="chevronForward" className="size-4" />
        </button>
      </div>
      {latest ? (
        <Card>
          <div className="flex gap-3">
            <UserAvatar
              size="sm"
              avatarUrl={latest.avatarUrl}
              displayName={latest.displayName}
              handle={latest.handle}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  {latest.name}
                </span>{" "}
                {latest.date}
              </p>
              <p className="line-clamp-2 text-sm break-words">{latest.body}</p>
            </div>
          </div>
        </Card>
      ) : null}
    </section>
  );
}
