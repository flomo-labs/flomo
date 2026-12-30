"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  loadFriendActivityAction,
  type DrawerPage,
} from "@/app/_activity/actions";
import type { DrawerItem } from "@/app/_activity/drawer-items";

// Com o painel lateral aberto, a lista se atualiza sozinha neste intervalo
// (sem tempo real, para não pesar no banco). Só conta com a aba visível.
export const ACTIVITY_REFRESH_MS = 10 * 60 * 1000;

// Dados do drawer de atividade (#722): primeira página ao ativar, "ver mais"
// por cursor e, se `autoRefresh`, recarga da primeira página a cada 10 minutos.
export function useFriendActivity({
  active,
  autoRefresh,
}: {
  active: boolean;
  autoRefresh: boolean;
}) {
  const [items, setItems] = useState<DrawerItem[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [followsAnyone, setFollowsAnyone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const lastFetch = useRef(0);

  const load = useCallback(
    (after: DrawerItem["cursor"] | null, silent = false) => {
      startTransition(async () => {
        const page: DrawerPage = await loadFriendActivityAction(after);
        if (!page.ok) {
          // Uma recarga automática que falha mantém o que já está na tela.
          if (!silent) setFailed(true);
          return;
        }
        lastFetch.current = Date.now();
        setFailed(false);
        setHasMore(page.hasMore);
        setFollowsAnyone(page.followsAnyone);
        setItems((current) =>
          after && current ? [...current, ...page.items] : page.items,
        );
      });
    },
    [],
  );

  // Ao desativar, limpa para a próxima abertura recomeçar do zero (ajuste
  // durante a renderização, sem efeito).
  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) setItems(null);
  }

  // Ao ativar, busca a primeira página.
  useEffect(() => {
    if (active) load(null);
  }, [active, load]);

  useEffect(() => {
    if (!active || !autoRefresh) return;
    const tick = () => {
      if (document.visibilityState === "visible") load(null, true);
    };
    const onVisible = () => {
      if (
        document.visibilityState === "visible" &&
        Date.now() - lastFetch.current >= ACTIVITY_REFRESH_MS
      ) {
        load(null, true);
      }
    };
    const id = setInterval(tick, ACTIVITY_REFRESH_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [active, autoRefresh, load]);

  return { items, followsAnyone, hasMore, failed, pending, load };
}
