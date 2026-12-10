"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import {
  ActivityList,
  type ActivityListLabels,
} from "@/components/activity/activity-list";
import { useFriendActivity } from "@/components/activity/use-friend-activity";
import { Icon } from "@/components/icon";
import { DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

export type ActivityDrawerLabels = ActivityListLabels & {
  open: string;
  close: string;
  title: string;
  description: string;
};

const DESKTOP_QUERY = "(min-width: 48rem)";
const STORAGE_KEY = "flomo:activity-dock";
// Folha do celular: abre com 60% da tela e vai até a tela toda; arrastada
// abaixo de 30% da tela, fecha.
const SHEET_OPEN_FRACTION = 0.6;
const SHEET_CLOSE_FRACTION = 0.3;

const subscribeDesktop = (onChange: () => void) => {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const getDesktop = () => window.matchMedia(DESKTOP_QUERY).matches;
const getServerDesktop = () => false;
const subscribeNothing = () => () => {};

// Estado do painel lateral, lembrado entre visitas (localStorage). Fica fora do
// React para o valor salvo valer já na primeira pintura, sem efeito.
const dockListeners = new Set<() => void>();
const subscribeDock = (onChange: () => void) => {
  dockListeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    dockListeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
};
const getDock = () => localStorage.getItem(STORAGE_KEY) === "1";
const getServerDock = () => false;
function setDock(next: boolean) {
  localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  dockListeners.forEach((l) => l());
}

// Drawer de atividade dos amigos (#722, ADR-005). Um botão no cabeçalho:
// - desktop: abre um painel fixo à direita que empurra a página (não bloqueia
//   o uso do app), lembra se estava aberto e se atualiza a cada 10 minutos;
// - celular: abre uma folha por baixo, que se arrasta até a tela toda.
// Só busca dados enquanto está aberto; fechar e abrir recarrega do começo.
export function ActivityDrawer({
  labels,
  placement,
}: {
  labels: ActivityDrawerLabels;
  // `inline`: botão dentro da pílula do cabeçalho, só no celular (abre a
  // folha). `edge`: aba na borda direita da tela, só no desktop (abre o painel
  // lateral). O cabeçalho e o layout montam um cada e o CSS esconde o que não
  // serve; cada um só cuida do seu modo, para o painel e a folha não
  // aparecerem duas vezes.
  placement: "inline" | "edge";
}) {
  const desktop = useSyncExternalStore(
    subscribeDesktop,
    getDesktop,
    getServerDesktop,
  );
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const dockPref = useSyncExternalStore(subscribeDock, getDock, getServerDock);
  const [sheetOpen, setSheetOpen] = useState(false);
  const mine = placement === "edge" ? desktop : !desktop;
  const open = mine && (desktop ? dockPref : sheetOpen);

  function set(next: boolean) {
    if (desktop) setDock(next);
    else setSheetOpen(next);
  }

  const dockOpen = open && desktop; // `open` já exige o modo deste botão
  useEffect(() => {
    if (!dockOpen) return;
    document.body.dataset.activityDock = "open";
    return () => {
      delete document.body.dataset.activityDock;
    };
  }, [dockOpen]);

  const data = useFriendActivity({ active: open, autoRefresh: desktop });
  const list = (
    <ActivityList
      labels={labels}
      {...data}
      onLoad={data.load}
      onNavigate={desktop ? undefined : () => set(false)}
    />
  );

  return (
    <>
      {placement === "edge" ? (
        <button
          type="button"
          aria-label={labels.open}
          aria-expanded={open}
          onClick={() => set(!open)}
          className={cn(
            "fixed top-1/2 z-sticky hidden h-14 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-l-field border border-r-0 border-border bg-nav-surface text-muted-foreground shadow-elevation-1 transition-[right] duration-base ease-standard hover:text-foreground md:flex",
            open ? "right-96" : "right-0",
          )}
        >
          <Icon name={open ? "chevronForward" : "time"} className="size-5" />
        </button>
      ) : (
        <div className="md:hidden">
          <button
            type="button"
            aria-label={labels.open}
            aria-expanded={open}
            onClick={() => set(!open)}
            className="relative grid size-control-lg shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground after:absolute after:-inset-1 after:rounded-full hover:text-foreground"
          >
            <Icon name="time" className="size-5" />
          </button>
        </div>
      )}
      {mounted && dockOpen
        ? createPortal(
            <aside
              aria-label={labels.title}
              className="fixed inset-y-0 right-0 z-sticky flex w-96 flex-col border-l border-border bg-background"
            >
              <PanelHeader labels={labels} onClose={() => set(false)} />
              <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
                {list}
              </div>
            </aside>,
            document.body,
          )
        : null}
      <DialogPrimitive.Root open={open && !desktop} onOpenChange={set}>
        <Sheet labels={labels} onClose={() => set(false)}>
          {list}
        </Sheet>
      </DialogPrimitive.Root>
    </>
  );
}

function PanelHeader({
  labels,
  onClose,
}: {
  labels: ActivityDrawerLabels;
  onClose: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 p-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-card-title">{labels.title}</h2>
        <p className="text-sm text-muted-foreground">{labels.description}</p>
      </div>
      <IconButton size="sm" aria-label={labels.close} onClick={onClose}>
        <Icon name="close" />
      </IconButton>
    </div>
  );
}

// Folha de baixo do celular, com altura ajustável pela alça: arrastar para
// cima aumenta até a tela toda, para baixo diminui e, bem baixo, fecha.
function Sheet({
  labels,
  onClose,
  children,
}: {
  labels: ActivityDrawerLabels;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [height, setHeight] = useState(() =>
    typeof window === "undefined"
      ? 0
      : Math.round(window.innerHeight * SHEET_OPEN_FRACTION),
  );
  const drag = useRef<{ y: number; h: number } | null>(null);

  function onDown(e: React.PointerEvent<HTMLDivElement>) {
    drag.current = { y: e.clientY, h: height };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    const next = drag.current.h + (drag.current.y - e.clientY);
    setHeight(Math.max(0, Math.min(window.innerHeight, next)));
  }
  function onUp() {
    drag.current = null;
    if (height < window.innerHeight * SHEET_CLOSE_FRACTION) {
      onClose();
      setHeight(Math.round(window.innerHeight * SHEET_OPEN_FRACTION));
    }
  }

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        style={{ height: height || undefined }}
        className="fixed inset-x-0 bottom-0 z-overlay flex max-h-dvh flex-col rounded-t-sheet bg-popover pb-[max(1rem,env(safe-area-inset-bottom))] text-sm text-popover-foreground ring-1 ring-foreground/10 outline-none duration-fast data-open:animate-in data-open:slide-in-from-bottom-full data-closed:animate-out data-closed:slide-out-to-bottom-full motion-reduce:animate-none!"
      >
        <div
          data-slot="activity-grabber"
          className="flex h-6 shrink-0 cursor-grab touch-none justify-center pt-2"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <span className="h-1 w-9 rounded-full bg-muted-foreground/50" />
        </div>
        <DialogPrimitive.Close
          render={
            <IconButton
              size="sm"
              aria-label={labels.close}
              className="absolute top-2 right-3"
            />
          }
        >
          <Icon name="close" />
        </DialogPrimitive.Close>
        <div className="flex min-w-0 flex-col gap-1 px-4 pt-2 pr-14 pb-3">
          <DialogPrimitive.Title className="text-card-title">
            {labels.title}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-sm text-muted-foreground">
            {labels.description}
          </DialogPrimitive.Description>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4">
          {children}
        </div>
      </DialogPrimitive.Popup>
    </DialogPortal>
  );
}
