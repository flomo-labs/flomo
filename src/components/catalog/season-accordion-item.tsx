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
  average,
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
  // Média do Flomo da temporada, ao lado do nome.
  average?: ReactNode;
  open: boolean;
  // Endereço que abre (ou, se já aberta, fecha) esta temporada.
  toggleHref: string;
  // Sem progresso (visitante, especiais), `summary` mostra só o texto.
  progress: { watched: number; total: number; label: string } | null;
  summary?: string;
  actions?: ReactNode;
  // Fica ao lado do andamento (comentários da temporada).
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
            <div className="flex flex-wrap items-center gap-x-2">
              <h3 className="m-0 text-base font-semibold whitespace-nowrap">
                <SeasonAccordionToggle
                  id={id}
                  panelId={panelId}
                  open={open}
                  href={toggleHref}
                >
                  {title}
                </SeasonAccordionToggle>
              </h3>
              {average}
            </div>
            <div className="flex items-center gap-x-3 whitespace-nowrap">
              {progress ? (
                <Progress
                  value={progress.watched}
                  max={progress.total}
                  aria-valuetext={progress.label}
                  className="items-center gap-x-2 gap-y-1 max-[360px]:[&_[data-slot=progress-track]]:hidden [&_[data-slot=progress-track]]:w-8 sm:[&_[data-slot=progress-track]]:w-28"
                  indicatorClassName={
                    progress.total > 0 && progress.watched >= progress.total
                      ? "bg-success"
                      : undefined
                  }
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
                <div className="relative z-10 flex empty:hidden">{extra}</div>
              ) : null}
            </div>
          </div>
        </div>
        {actions}
      </div>
      {open ? (
        <div
          id={panelId}
          role="region"
          aria-labelledby={id}
          className="flex flex-col gap-3 px-3 pt-4 pb-3"
        >
          {children}
        </div>
      ) : null}
    </Card>
  );
}
