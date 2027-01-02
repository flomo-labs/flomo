"use client";

import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icon";
import { IconButton } from "@/components/ui/icon-button";

// Painel lateral do desktop: fixo à direita, empurra a página e não bloqueia o
// uso dela (atividade dos amigos, #722).

const DESKTOP_QUERY = "(min-width: 48rem)";

const subscribeDesktop = (onChange: () => void) => {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const getDesktop = () => window.matchMedia(DESKTOP_QUERY).matches;
const getServerDesktop = () => false;

export function useIsDesktop() {
  return useSyncExternalStore(subscribeDesktop, getDesktop, getServerDesktop);
}

export function SidePanel({
  title,
  closeLabel,
  onClose,
  children,
}: {
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    document.body.dataset.sidePanel = "open";
    return () => {
      delete document.body.dataset.sidePanel;
    };
  }, []);

  return createPortal(
    <aside
      aria-label={title}
      className="fixed inset-y-0 right-0 z-sticky flex w-96 flex-col border-l border-border bg-background"
    >
      <div className="flex items-center justify-between gap-3 p-4">
        <h2 className="text-section-title min-w-0 break-words">{title}</h2>
        <IconButton size="sm" aria-label={closeLabel} onClick={onClose}>
          <Icon name="close" />
        </IconButton>
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
        {children}
      </div>
    </aside>,
    document.body,
  );
}
