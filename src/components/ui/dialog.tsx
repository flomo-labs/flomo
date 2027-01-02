"use client";

import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/icon";

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-overlay bg-black/20 transition-opacity duration-fast supports-backdrop-filter:backdrop-blur-xs data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
}

// O `DialogHeader` leva o botão de fechar na própria linha do título (junto das
// ações dele, se houver). Ele avisa o `DialogContent`, que então não desenha o
// "x" solto no canto; sem `DialogHeader`, o "x" continua no canto.
const HeaderContext = React.createContext<(has: boolean) => void>(() => {});

function DialogCloseButton({
  className,
  label = "Fechar",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <DialogPrimitive.Close
      data-slot="dialog-close"
      render={<Button variant="outline" className={className} size="icon-sm" />}
    >
      <Icon name="close" />
      <span className="sr-only">{label}</span>
    </DialogPrimitive.Close>
  );
}

// O `DialogFooter` (opcional) avisa o `DialogContent`, que marca o popup com
// `data-footer` e o tipo do rodapé, para o cabeçalho e o corpo se ajustarem:
// - `default`: botões na base; o fechar continua no topo.
// - `bar`: janela com algo a salvar. No celular os dois botões sobem para a
//   linha do título (saída à esquerda, ação à direita); no computador ficam no
//   rodapé, à direita. Sem "x": a saída é o próprio botão, o Esc ou o véu.
// - `confirm`: confirmação ou lista de escolhas. Título e descrição ao centro,
//   botões na base (empilhados no celular), sem "x".
type FooterLayout = "default" | "bar" | "confirm";

const FooterContext = React.createContext<
  (layout: FooterLayout | null) => void
>(() => {});

// Arrastar a alça para baixo além deste limite fecha o sheet (#115).
const SHEET_DRAG_CLOSE_PX = 80;
// Sheet `resizable`: abre com 60% da tela, a alça muda a altura até a tela toda
// e, abaixo de 30% da tela, fecha.
const SHEET_OPEN_FRACTION = 0.6;
const SHEET_CLOSE_FRACTION = 0.3;

function DialogContent({
  className,
  children,
  showCloseButton = true,
  resizable = false,
  style,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean;
  // Bottom sheet de altura ajustável pela alça (celular): abre com 60% da tela,
  // arrastar para cima aumenta até a tela toda, para baixo diminui e, bem
  // baixo, fecha. Sem a prop, a alça só fecha ao arrastar para baixo.
  resizable?: boolean;
}) {
  const popupRef = React.useRef<HTMLDivElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const dragStartY = React.useRef<number | null>(null);
  const [hasHeader, setHasHeader] = React.useState(false);
  const [footer, setFooter] = React.useState<FooterLayout | null>(null);
  const [height, setHeight] = React.useState<number | null>(null);
  const resizeStart = React.useRef<{ y: number; h: number } | null>(null);

  // Todo diálogo e bottom sheet tem cabeçalho e corpo (rodapé é opcional).
  React.useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const popup = popupRef.current;
    if (!popup) return;
    for (const slot of ["dialog-header", "dialog-body"]) {
      if (!popup.querySelector(`[data-slot="${slot}"]`)) {
        console.error(
          `DialogContent sem ${slot === "dialog-header" ? "DialogHeader" : "DialogBody"}: header e body são obrigatórios (docs/design-system/componentes.md).`,
        );
      }
    }
  }, []);

  function onDragStart(event: React.PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    if (resizable) {
      const h = popupRef.current?.offsetHeight ?? 0;
      resizeStart.current = { y: event.clientY, h };
      setHeight(h);
      return;
    }
    dragStartY.current = event.clientY;
    if (popupRef.current) popupRef.current.style.transition = "none";
  }

  function onDragMove(event: React.PointerEvent<HTMLDivElement>) {
    if (resizeStart.current) {
      const next =
        resizeStart.current.h + (resizeStart.current.y - event.clientY);
      setHeight(Math.max(0, Math.min(window.innerHeight, next)));
      return;
    }
    if (dragStartY.current === null || !popupRef.current) return;
    const dy = Math.max(0, event.clientY - dragStartY.current);
    popupRef.current.style.translate = `0 ${dy}px`;
  }

  function onDragEnd(event: React.PointerEvent<HTMLDivElement>) {
    if (resizeStart.current) {
      resizeStart.current = null;
      if ((height ?? 0) < window.innerHeight * SHEET_CLOSE_FRACTION) {
        closeRef.current?.click();
        setHeight(null);
      }
      return;
    }
    const start = dragStartY.current;
    dragStartY.current = null;
    const popup = popupRef.current;
    if (start === null || !popup) return;
    // Fechando ou voltando, a folha parte de onde o dedo a deixou.
    popup.style.transition = "";
    popup.style.translate = "";
    if (event.clientY - start > SHEET_DRAG_CLOSE_PX) {
      closeRef.current?.click();
    }
  }

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        ref={popupRef}
        data-slot="dialog-content"
        data-footer={footer ?? undefined}
        style={
          resizable
            ? {
                ...style,
                height:
                  height ??
                  (typeof window === "undefined"
                    ? undefined
                    : Math.round(window.innerHeight * SHEET_OPEN_FRACTION)),
              }
            : style
        }
        className={cn(
          // Celular (abaixo de sm): bottom sheet colado na base, largura
          // total, topo arredondado e área segura do iPhone. De sm para cima:
          // centralizado (#115). Altura limitada a `dvh` e rolagem própria, para
          // caber com o teclado aberto e no zoom de 200%.
          "group/dialog fixed z-overlay flex w-full flex-col overflow-hidden bg-sheet max-sm:max-h-[90dvh] sm:max-h-[calc(100dvh-2rem)] text-sm text-popover-foreground ring-1 ring-foreground/10 transition-[opacity,scale,translate] duration-fast ease-out outline-none max-sm:bottom-0 max-sm:left-0 max-sm:rounded-t-sheet max-sm:data-starting-style:translate-y-full max-sm:data-ending-style:translate-y-full sm:top-1/2 sm:left-1/2 sm:max-w-sm sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-card sm:data-starting-style:scale-95 sm:data-starting-style:opacity-0 sm:data-ending-style:scale-95 sm:data-ending-style:opacity-0 motion-reduce:transition-none",
          resizable && "max-sm:max-h-dvh",
          className,
        )}
        {...props}
      >
        <div
          aria-hidden
          data-slot="dialog-grabber"
          className="absolute inset-x-0 top-0 z-overlay flex h-6 cursor-grab touch-none justify-center pt-2 sm:hidden"
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
        >
          <span className="h-1 w-9 rounded-full bg-muted-foreground/50" />
        </div>
        <DialogPrimitive.Close
          ref={closeRef}
          tabIndex={-1}
          aria-hidden
          className="hidden"
        />
        <HeaderContext value={setHasHeader}>
          <FooterContext value={setFooter}>{children}</FooterContext>
        </HeaderContext>
        {showCloseButton && !hasHeader && (
          <DialogCloseButton className="absolute top-2 right-2" />
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  );
}

// Cabeçalho do diálogo e do bottom sheet: o título e, na mesma linha, as ações
// do cabeçalho (`actions`) e o botão de fechar à direita; a descrição (e o que
// mais vier) fica abaixo, na largura toda. No celular o título fica ao centro;
// no computador, à esquerda (ao centro nas confirmações).
function DialogHeader({
  className,
  children,
  actions,
  showCloseButton = true,
  closeLabel,
  ...props
}: Omit<React.ComponentProps<"div">, "title"> & {
  actions?: React.ReactNode;
  showCloseButton?: boolean;
  // Nome acessível do botão de fechar, quando a tela traduz os próprios textos.
  closeLabel?: string;
}) {
  const setHasHeader = React.useContext(HeaderContext);
  React.useLayoutEffect(() => {
    if (!showCloseButton) return;
    setHasHeader(true);
    return () => setHasHeader(false);
  }, [setHasHeader, showCloseButton]);
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        "grid shrink-0 px-4 pt-6 pb-2 sm:pt-4 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 *:[&:not([data-slot=dialog-title],[data-slot=dialog-header-actions])]:col-span-full *:data-[slot=dialog-title]:col-start-1 *:data-[slot=dialog-title]:row-start-1 *:data-[slot=dialog-title]:self-center",
        // Celular: o título ocupa a linha toda, ao centro, e o fechar fica por
        // cima, no canto (#537).
        showCloseButton &&
          "max-sm:*:data-[slot=dialog-title]:col-span-full max-sm:*:data-[slot=dialog-title]:px-13 max-sm:*:data-[slot=dialog-title]:text-center",
        // Rodapé `confirm`: sem "x", título e descrição ao centro.
        "max-sm:group-data-[footer=confirm]/dialog:text-center group-data-[footer=confirm]/dialog:*:data-[slot=dialog-header-actions]:hidden group-data-[footer=confirm]/dialog:*:data-[slot=dialog-title]:col-span-full group-data-[footer=confirm]/dialog:*:data-[slot=dialog-title]:px-0",
        // Rodapé `bar`: sem "x". No celular o título divide a linha com os dois
        // botões do rodapé, que sobem até ela.
        "group-data-[footer=bar]/dialog:*:data-[slot=dialog-header-actions]:hidden max-sm:group-data-[footer=bar]/dialog:*:data-[slot=dialog-title]:col-span-full max-sm:group-data-[footer=bar]/dialog:*:data-[slot=dialog-title]:grid max-sm:group-data-[footer=bar]/dialog:*:data-[slot=dialog-title]:min-h-touch max-sm:group-data-[footer=bar]/dialog:*:data-[slot=dialog-title]:content-center max-sm:group-data-[footer=bar]/dialog:*:data-[slot=dialog-title]:px-(--dialog-title-inset,6.5rem) max-sm:group-data-[footer=bar]/dialog:*:data-[slot=dialog-title]:text-center max-sm:group-data-[footer=bar]/dialog:*:data-[slot=dialog-title]:text-base",
        // O título não cabe entre os botões (tela estreita ou texto longo): vai
        // para baixo deles (`fitBarTitle`).
        "max-sm:group-data-title-below/dialog:*:data-[slot=dialog-title]:px-0! max-sm:group-data-title-below/dialog:*:data-[slot=dialog-title]:pt-13",
        className,
      )}
      {...props}
    >
      {children}
      <div
        data-slot="dialog-header-actions"
        className="col-start-2 row-start-1 flex items-center gap-2"
      >
        {actions}
        {showCloseButton && <DialogCloseButton label={closeLabel} />}
      </div>
    </div>
  );
}

// Corpo do diálogo e do bottom sheet: o único que rola. Ocupa o espaço entre o
// cabeçalho e o rodapé (se houver) e usa a barra fina e discreta dos menus. Sem
// rodapé, cuida da área segura do iPhone na base.
function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-body"
      className={cn(
        "grid min-h-0 flex-1 content-start gap-4 overflow-y-auto overscroll-contain px-4 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))] group-data-[footer=confirm]/dialog:pb-4 group-data-[footer=default]/dialog:pb-4 sm:group-data-[footer=bar]/dialog:pb-4 max-sm:group-data-[footer=confirm]/dialog:**:data-[slot=dialog-description]:text-center [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]",
        className,
      )}
      {...props}
    />
  );
}

// Rodapé `bar` no celular: os botões ficam sobre a linha do título. Mede os
// dois e reserva a mesma largura dos dois lados, para o título ficar ao centro.
// Se ele não couber numa linha no que sobra, marca o popup para o título descer
// para baixo dos botões, em vez de ficar por baixo deles.
function fitBarTitle(popup: HTMLElement, footer: HTMLElement) {
  const title = popup.querySelector<HTMLElement>('[data-slot="dialog-title"]');
  if (!title) return;
  const side = Math.max(
    0,
    ...Array.from(footer.children, (el) => (el as HTMLElement).offsetWidth),
  );
  // 16px da borda até o botão (`px-4`) e 8px de folga até o título.
  const inset = 16 + side + 8;
  title.style.whiteSpace = "nowrap";
  const range = document.createRange();
  range.selectNodeContents(title);
  const text = range.getBoundingClientRect?.().width ?? 0;
  title.style.whiteSpace = "";
  popup.style.setProperty("--dialog-title-inset", `${inset}px`);
  // A linha do título tem o mesmo `px-4` do cabeçalho dos dois lados.
  popup.toggleAttribute(
    "data-title-below",
    text > popup.clientWidth - 2 * inset,
  );
}

// Rodapé opcional: fora da rolagem, com as ações. `layout` diz que tipo de
// janela é (ver `FooterLayout`). No `bar`, a saída é o primeiro filho e a ação,
// o último.
function DialogFooter({
  className,
  layout = "default",
  ...props
}: React.ComponentProps<"div"> & {
  layout?: FooterLayout;
}) {
  const setFooter = React.useContext(FooterContext);
  const footerRef = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    setFooter(layout);
    return () => setFooter(null);
  }, [setFooter, layout]);
  // A cada desenho, porque o texto dos botões muda ("Enviando…").
  React.useLayoutEffect(() => {
    const footer = footerRef.current;
    const popup = footer?.closest<HTMLElement>('[data-slot="dialog-content"]');
    if (layout !== "bar" || !footer || !popup) return;
    const fit = () => fitBarTitle(popup, footer);
    fit();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    for (const el of [popup, ...footer.children]) observer?.observe(el);
    return () => {
      observer?.disconnect();
      popup.removeAttribute("data-title-below");
    };
  });
  return (
    <div
      ref={footerRef}
      data-slot="dialog-footer"
      className={cn(
        "flex shrink-0 gap-2 sm:flex-row sm:justify-end sm:rounded-b-card sm:border-t sm:p-3",
        layout === "bar"
          ? // Celular: sobre a linha do título, sem tirar o toque do resto.
            "max-sm:pointer-events-none max-sm:absolute max-sm:inset-x-0 max-sm:top-6 max-sm:items-center max-sm:justify-between max-sm:px-4 max-sm:*:pointer-events-auto max-sm:*:last:ml-auto"
          : "flex-col-reverse max-sm:p-4 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))]",
        className,
      )}
      {...props}
    />
  );
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        "font-heading text-lg leading-tight font-semibold text-balance",
        className,
      )}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        "text-sm text-muted-foreground *:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogBody,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
