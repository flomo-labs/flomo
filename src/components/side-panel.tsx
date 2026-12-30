"use client";

import { type ReactNode, useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icon";
import { IconButton } from "@/components/ui/icon-button";

// Painel lateral do desktop: fixo à direita, empurra a página e não bloqueia o
// uso dela (atividade dos amigos, #722, e comentários, #1166). Um por vez.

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

// Quem toma o lugar do painel da atividade enquanto está aberto (hoje, os
// comentários). Guarda como fechá-lo, para a aba da atividade voltar a ela.
let claim: (() => void) | null = null;
const listeners = new Set<() => void>();
const subscribeClaim = (onChange: () => void) => {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
};
const getClaimed = () => claim !== null;
const getServerClaimed = () => false;
function setClaim(next: (() => void) | null) {
  claim = next;
  listeners.forEach((l) => l());
}

export function claimSidePanel(close: () => void) {
  setClaim(close);
  return () => {
    if (claim === close) setClaim(null);
  };
}

export function releaseSidePanel() {
  claim?.();
}

export function useSidePanelClaimed() {
  return useSyncExternalStore(subscribeClaim, getClaimed, getServerClaimed);
}

// Os painéis podem trocar de lugar em commits diferentes: conta quantos estão
// montados para o atributo não sumir enquanto houver um.
let mountedPanels = 0;

export function SidePanel({
  title,
  closeLabel,
  onClose,
  toolbar,
  footer,
  children,
}: {
  title: string;
  closeLabel: string;
  onClose: () => void;
  // Fica abaixo do título, fora da rolagem.
  toolbar?: ReactNode;
  // Fica na base, fora da rolagem.
  footer?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    mountedPanels += 1;
    document.body.dataset.sidePanel = "open";
    return () => {
      mountedPanels -= 1;
      if (mountedPanels === 0) delete document.body.dataset.sidePanel;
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
      {toolbar ? <div className="px-4 pb-3">{toolbar}</div> : null}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
        {children}
      </div>
      {footer ? (
        <div className="border-t border-border p-4">{footer}</div>
      ) : null}
    </aside>,
    document.body,
  );
}
