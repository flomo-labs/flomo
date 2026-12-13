"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { unreadCountAction } from "@/app/_notifications/actions";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { NotificationsLabels } from "./labels";
import { NotificationList } from "./notification-list";
import { useNotifications } from "./use-notifications";
import {
  getServerUnread,
  getUnread,
  lastUnreadFetch,
  setUnread,
  subscribeUnread,
} from "./unread-store";

// A contagem é buscada de novo a cada navegação e quando a aba volta a ficar
// visível, no mínimo a cada 60 s (#826); o servidor ainda a guarda por cerca
// de 60 s. Sem timer em segundo plano.
export const UNREAD_REFRESH_MS = 60_000;
const MAX_BADGE = 99;

export const NOTIFICATIONS_PATH = "/notificacoes";

// Sino do cabeçalho (#826): selo com a contagem e painel suspenso com a lista,
// "Marcar todas como lidas" e um botão para a página própria. Abrir o painel
// não marca nada como lido.
export function NotificationBell({
  initialCount,
  labels,
}: {
  initialCount: number | null;
  labels: NotificationsLabels;
}) {
  const [open, setOpen] = useState(false);
  const count = useSyncExternalStore(
    subscribeUnread,
    getUnread,
    getServerUnread,
  );
  // Antes de a contagem do servidor entrar no armazém, vale a da renderização.
  const shown = count ?? initialCount;

  useEffect(() => {
    setUnread(initialCount);
  }, [initialCount]);

  const pathname = usePathname();
  useEffect(() => {
    // Cada navegação pede a contagem (o cache de servidor segura o excesso).
    let cancelled = false;
    void unreadCountAction().then((n) => {
      if (!cancelled) setUnread(n);
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastUnreadFetch() >= UNREAD_REFRESH_MS
      ) {
        void unreadCountAction().then(setUnread);
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const data = useNotifications({ active: open });
  const unread = shown ?? 0;
  const ariaLabel =
    unread === 0
      ? labels.open
      : unread === 1
        ? labels.openUnreadOne
        : labels.openUnreadMany.replace(
            "{count}",
            unread > MAX_BADGE ? `${MAX_BADGE}+` : String(unread),
          );

  async function markAll() {
    if (!(await data.markAll())) toast.error(labels.markAllFailed);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={ariaLabel}
        className="relative grid size-control-lg shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground outline-none transition-colors duration-fast after:absolute after:-inset-1 after:rounded-full hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:text-foreground"
      >
        <Icon name="notifications" filled={open} className="size-5" />
        {unread > 0 ? (
          <span
            aria-hidden
            className={cn(
              "absolute top-0.5 right-0 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 text-label-caps leading-none font-semibold text-primary-foreground ring-2 ring-background",
            )}
          >
            {unread > MAX_BADGE ? `${MAX_BADGE}+` : unread}
          </span>
        ) : null}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={12}
        aria-label={labels.title}
        className="flex max-h-[min(34rem,calc(100dvh-6rem))] w-[calc(100vw-1rem)] max-w-sm flex-col p-0 md:w-96"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
          <h2 className="text-base font-semibold">{labels.title}</h2>
          <Button
            variant="ghost"
            size="sm"
            disabled={unread === 0}
            onClick={markAll}
          >
            {labels.markAll}
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <NotificationList
            items={data.items}
            hasMore={data.hasMore}
            failed={data.failed}
            pending={data.pending}
            labels={labels}
            onReload={data.reload}
            onLoadMore={data.loadMore}
            onOpen={data.markRead}
            onNavigate={() => setOpen(false)}
          />
        </div>
        <div className="border-t border-border p-2">
          <Button
            variant="ghost"
            className="w-full"
            render={
              <Link href={NOTIFICATIONS_PATH} onClick={() => setOpen(false)} />
            }
            nativeButton={false}
          >
            {labels.viewAll}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
