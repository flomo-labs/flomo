"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import {
  loadNotificationsAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/_notifications/actions";
import type {
  NotificationPageView,
  NotificationView,
} from "@/app/_notifications/view";
import { adjustUnread, clearUnread } from "./unread-store";

// Dados da central (#826), do painel e da página: primeira página ao ativar,
// "ver mais" por cursor, marcar uma ou todas como lidas. Abrir NÃO marca nada.
export function useNotifications({ active }: { active: boolean }) {
  const [items, setItems] = useState<NotificationView[] | null>(null);
  const [cursor, setCursor] =
    useState<NotificationPageView["nextCursor"]>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  const load = useCallback((after: NotificationPageView["nextCursor"]) => {
    startTransition(async () => {
      const result = await loadNotificationsAction(after);
      if (!result.ok) {
        setFailed(true);
        return;
      }
      setFailed(false);
      setCursor(result.page.nextCursor);
      setItems((current) =>
        after && current
          ? [...current, ...result.page.items]
          : result.page.items,
      );
    });
  }, []);

  // Ao desativar, limpa para a próxima abertura recomeçar do zero (ajuste
  // durante a renderização, sem efeito).
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) {
      setItems(null);
      setCursor(null);
      setFailed(false);
    }
  }

  useEffect(() => {
    if (active) load(null);
  }, [active, load]);

  const markRead = (id: string) => {
    const target = items?.find((n) => n.id === id);
    if (!target || target.read) return;
    setItems((current) =>
      (current ?? []).map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
    adjustUnread(-1);
    void markNotificationReadAction({ id });
  };

  const markAll = useCallback(async () => {
    const ok = await markAllNotificationsReadAction();
    if (!ok) return false;
    setItems((current) => (current ?? []).map((n) => ({ ...n, read: true })));
    clearUnread();
    return true;
  }, []);

  return {
    items,
    hasMore: cursor !== null,
    failed,
    pending,
    reload: () => load(null),
    loadMore: () => load(cursor),
    markRead,
    markAll,
  };
}
