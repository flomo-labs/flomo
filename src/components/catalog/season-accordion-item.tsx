import type { ReactNode } from "react";
import { cn } from "cn";
import { Icon } from "@/components/icon";
import { Progress } from "@/components/ui/progress";
import { SeasonAccordionToggle } from "./season-accordion-toggle";
import { Card } from "@/components/ui/card";

// Uma temporada da sanfona da tela do título (#255): cabeçalho com o nome, a
// barra de progresso e as ações (marcar, menu), e o painel com os episódios,
// só quando aberta. A abertura vive na URL (`?temporada=`), então uma aberta
// por vez e o painel é renderizado no servidor.
export function SeasonAccordionItem({
  id,
  title,
  open,
  toggleHref,
  progress,
  summary,
  actions,
  extra,
  children,
}: {
  id: string;
  title: string;
  open: boolean;
  // Endereço que abre (ou, se já aberta, fecha) esta temporada.
  toggleHref: string;
  // Sem progresso (visitante, especiais), `summary` mostra só o texto.
  progress: { watched: number; total: number; label: string } | null;
  summary?: string;
  actions?: ReactNode;
  // No celular, fica sob o progresso: ao lado das ações não caberia.
  extra?: ReactNode;
  children?: ReactNode;
}) {
  const panelId = `${id}-painel`;
  return (
    <Card padding="none">
      <div
        className={cn(
          "flex items-center gap-2 p-2 pr-3",
          // Aberta, o cabeçalho acompanha a rolagem enquanto a lista de
          // episódios da temporada passa: o botão de marcar e o menu ficam à mão.
          // Raio = o do cartão menos a borda de 1px, para não esconder a borda
          // nos cantos, e arredondado embaixo também (ele encosta nos episódios).
          // Fundo opaco, borda e sombra de elevação o separam do que rola atrás.
          open &&
            "sticky top-16 z-sticky rounded-card border border-border bg-surface shadow-elevation-2",
        )}
      >
        {/* Chevron no meio da altura do cabeçalho (como no mockup); o botão
            do título se estica por cima de toda esta área (`before:inset-0`),
            então o toque pega o chevron, o título e a barra. */}
        <div className="relative flex min-h-touch min-w-0 flex-1 items-center gap-3 pl-2">
          <Icon
            name="chevronForward"
            aria-hidden
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none",
              open && "rotate-90",
            )}
          />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h3 className="m-0 text-base font-semibold">
              <SeasonAccordionToggle
                id={id}
                panelId={panelId}
                open={open}
                href={toggleHref}
              >
                {title}
              </SeasonAccordionToggle>
            </h3>
            {progress ? (
              <Progress
                value={progress.watched}
                max={progress.total}
                aria-valuetext={progress.label}
                className="flex-nowrap items-center gap-2 [&_[data-slot=progress-track]]:w-14 sm:[&_[data-slot=progress-track]]:w-28"
              >
                <span className="order-last text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                  {progress.label}
                </span>
              </Progress>
            ) : summary ? (
              <p className="text-xs text-muted-foreground">{summary}</p>
            ) : null}
            {extra ? (
              // Acima da área esticada do botão do título.
              <div className="relative z-10 w-fit sm:hidden">{extra}</div>
            ) : null}
          </div>
        </div>
        {extra ? <div className="hidden sm:block">{extra}</div> : null}
        {actions}
      </div>
      {open ? (
        <div
          id={panelId}
          role="region"
          aria-labelledby={id}
          className={cn("flex flex-col gap-3 px-3 pb-3")}
        >
          {children}
        </div>
      ) : null}
    </Card>
  );
}
