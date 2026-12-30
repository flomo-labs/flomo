"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useState, useSyncExternalStore } from "react";
import {
  ActivityList,
  type ActivityListLabels,
} from "@/components/activity/activity-list";
import { useFriendActivity } from "@/components/activity/use-friend-activity";
import { Icon } from "@/components/icon";
import {
  releaseSidePanel,
  SidePanel,
  useIsDesktop,
  useSidePanelClaimed,
} from "@/components/side-panel";
import {
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type ActivityDrawerLabels = ActivityListLabels & {
  open: string;
  close: string;
  title: string;
};

const STORAGE_KEY = "flomo:activity-dock";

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
  const desktop = useIsDesktop();
  const claimed = useSidePanelClaimed();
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

  // Com os comentários abertos, o painel deles ocupa este lugar; a atividade
  // continua ligada e volta como estava quando eles fecham.
  const dockOpen = open && desktop; // `open` já exige o modo deste botão
  const dockShown = dockOpen && !claimed;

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
          aria-expanded={dockShown}
          onClick={() => {
            if (!claimed) return set(!open);
            releaseSidePanel();
            set(true);
          }}
          className={cn(
            "fixed top-1/2 z-sticky hidden h-14 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-l-field border border-r-0 border-border bg-nav-surface text-muted-foreground shadow-elevation-1 transition-[right] duration-base ease-standard hover:text-foreground md:flex",
            dockOpen || claimed ? "right-96" : "right-0",
          )}
        >
          <Icon
            name={dockShown ? "chevronForward" : "time"}
            className="size-5"
          />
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
      {mounted && dockShown ? (
        <SidePanel
          title={labels.title}
          closeLabel={labels.close}
          onClose={() => set(false)}
        >
          {list}
        </SidePanel>
      ) : null}
      <DialogPrimitive.Root open={open && !desktop} onOpenChange={set}>
        <Sheet labels={labels}>{list}</Sheet>
      </DialogPrimitive.Root>
    </>
  );
}

// Folha de baixo do celular: `DialogContent resizable` (altura ajustável pela
// alça: para cima aumenta até a tela toda, para baixo diminui e, bem baixo,
// fecha). Cabeçalho fixo, só a lista rola.
function Sheet({
  labels,
  children,
}: {
  labels: ActivityDrawerLabels;
  children: React.ReactNode;
}) {
  return (
    <DialogContent resizable showCloseButton={false}>
      <DialogHeader closeLabel={labels.close}>
        <DialogTitle className="text-section-title">{labels.title}</DialogTitle>
      </DialogHeader>
      <DialogBody>{children}</DialogBody>
    </DialogContent>
  );
}
