"use client";

import type { NotificationView } from "@/app/_notifications/view";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { NotificationsLabels } from "./labels";
import { NotificationRow } from "./notification-row";

// Estados da lista de notificações (#826), iguais no painel e na página:
// carregando (linhas esqueleto), erro com nova tentativa, vazio e lista com
// "Ver mais". Quem usa decide o que cerca a lista.
export function NotificationList({
  items,
  hasMore,
  failed,
  pending,
  labels,
  onReload,
  onLoadMore,
  onOpen,
  onNavigate,
}: {
  items: NotificationView[] | null;
  hasMore: boolean;
  failed: boolean;
  pending: boolean;
  labels: NotificationsLabels;
  onReload: () => void;
  onLoadMore: () => void;
  onOpen: (id: string) => void;
  onNavigate?: () => void;
}) {
  if (items === null && failed) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 px-4 py-8 text-center"
      >
        <p className="text-muted-foreground">{labels.error}</p>
        <Button variant="outline" size="sm" onClick={onReload}>
          {labels.retry}
        </Button>
      </div>
    );
  }
  if (items === null) {
    return (
      <div role="status" aria-label={labels.loading} className="flex flex-col">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex min-h-touch items-center gap-3 px-4 py-3"
          >
            <Skeleton className="size-control shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-3.5 w-4/5" />
              <Skeleton className="h-3 w-12" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
        <Icon
          name="notifications"
          className="size-7 text-muted-foreground/50"
        />
        <p className="font-semibold">{labels.empty}</p>
        <p className="text-sm text-muted-foreground">{labels.emptyHint}</p>
      </div>
    );
  }
  return (
    <>
      <ul className="flex flex-col divide-y divide-border">
        {items.map((item) => (
          <NotificationRow
            key={item.id}
            item={item}
            labels={labels}
            onOpen={onOpen}
            onNavigate={onNavigate}
          />
        ))}
      </ul>
      {failed ? (
        <p
          role="alert"
          className="px-4 py-3 text-center text-sm text-muted-foreground"
        >
          {labels.error}
        </p>
      ) : null}
      {hasMore ? (
        <div className="flex justify-center px-4 py-3">
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={onLoadMore}
          >
            {labels.loadMore}
          </Button>
        </div>
      ) : null}
    </>
  );
}
