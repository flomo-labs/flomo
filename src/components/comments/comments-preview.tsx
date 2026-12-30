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

// Prévia dos comentários na tela do título: no celular, uma linha (título,
// total e fotos), para não empurrar o conteúdo; na coluna da direita, um
// cartão com os dois mais recentes. O cartão inteiro abre o painel.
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
  return (
    <section aria-labelledby="comentarios">
      <Card padding="none" className="relative">
        <div className="flex min-h-touch items-center gap-3 px-4 py-2 two-col:pt-4 two-col:pb-0">
          <div className="min-w-0 flex-1">
            <SectionHeader
              id="comentarios"
              title={
                <>
                  {labels.title}{" "}
                  <span className="font-normal text-muted-foreground">
                    {total}
                  </span>
                </>
              }
            />
          </div>
          <span className="flex -space-x-2 two-col:hidden">
            {items.map((item) => (
              <UserAvatar
                key={item.id}
                size="sm"
                avatarUrl={item.avatarUrl}
                displayName={item.displayName}
                handle={item.handle}
              />
            ))}
          </span>
          <button
            type="button"
            aria-label={labels.openAll}
            onClick={() => panel.open({ seasonId: null })}
            className="flex cursor-pointer items-center gap-1 text-sm text-accent-text outline-none before:absolute before:inset-0 before:rounded-card focus-visible:before:ring-3 focus-visible:before:ring-ring/50"
          >
            <span className="hidden two-col:inline">{labels.seeAll}</span>
            <Icon name="chevronForward" className="size-4" />
          </button>
        </div>
        {items.length > 0 ? (
          <ul className="hidden divide-y divide-border px-4 pb-2 two-col:block">
            {items.map((item) => (
              <li key={item.id} className="flex gap-2 py-2">
                <UserAvatar
                  size="sm"
                  avatarUrl={item.avatarUrl}
                  displayName={item.displayName}
                  handle={item.handle}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {item.name}
                    </span>{" "}
                    {item.date}
                  </p>
                  <p className="line-clamp-2 text-sm break-words">
                    {item.body}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="hidden pb-4 two-col:block" />
        )}
      </Card>
    </section>
  );
}
