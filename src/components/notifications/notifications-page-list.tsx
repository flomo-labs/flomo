"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { NotificationsLabels } from "./labels";
import { NotificationList } from "./notification-list";
import { useNotifications } from "./use-notifications";
import { getServerUnread, getUnread, subscribeUnread } from "./unread-store";
import { useSyncExternalStore } from "react";

// Lista da página `/notificacoes` (#826): a mesma lista do painel, com mais
// espaço. Abrir a página não marca nada como lido.
export function NotificationsPageList({
  labels,
}: {
  labels: NotificationsLabels;
}) {
  const data = useNotifications({ active: true });
  const count = useSyncExternalStore(
    subscribeUnread,
    getUnread,
    getServerUnread,
  );
  const hasUnread =
    count !== null ? count > 0 : (data.items ?? []).some((n) => !n.read);

  return (
    <div className="flex flex-col gap-3">
      {/* Sem notificações, não há o que marcar. */}
      {data.items?.length === 0 ? null : (
        <div className="flex justify-end">
          <Button
            variant="outline"
            disabled={!hasUnread}
            onClick={async () => {
              if (!(await data.markAll())) toast.error(labels.markAllFailed);
            }}
          >
            {labels.markAll}
          </Button>
        </div>
      )}
      <Card className="overflow-hidden p-0">
        <NotificationList
          items={data.items}
          hasMore={data.hasMore}
          failed={data.failed}
          pending={data.pending}
          labels={labels}
          onReload={data.reload}
          onLoadMore={data.loadMore}
          onOpen={data.markRead}
        />
      </Card>
    </div>
  );
}
