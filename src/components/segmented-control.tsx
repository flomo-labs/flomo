"use client";

import { useEffect, useRef, useState } from "react";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "cn";
import { Icon, type IconName } from "@/components/icon";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type Option<T extends string> = {
  value: T;
  label: string;
  // Opção desabilitada; com `hint`, uma dica explica o motivo.
  disabled?: boolean;
  hint?: string;
  // Com ícone, só ele aparece e o `label` vira o nome para o leitor de tela.
  icon?: IconName;
};

// Troca de visão em pílula (filtro de lista vai no `FilterMenu`): trilha cinza arredondada, opção ativa preenchida em
// magenta com texto branco. A pílula magenta é um indicador que desliza até a
// opção escolhida (sem animação com `prefers-reduced-motion`). O foco do
// teclado aparece como anel na trilha, não na opção: o anel da opção ocuparia
// a folga de 3px entre a pílula e a trilha. A escolha vive
// em quem usa (estado da tela), este componente só desenha e avisa a troca.
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
}: {
  value: T;
  onChange: (value: T) => void;
  options: readonly Option<T>[];
  ariaLabel: string;
}) {
  // Quando as opções não cabem na largura, a trilha rola na horizontal (sem
  // barra) e um degradê na borda direita avisa que há mais; a opção escolhida
  // é trazida para a vista.
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const update = () =>
      setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer?.disconnect();
    };
  }, []);
  useEffect(() => {
    scroller.current
      ?.querySelector("[data-active]")
      ?.scrollIntoView?.({ inline: "nearest", block: "nearest" });
  }, [value]);

  return (
    <div
      ref={scroller}
      className={cn(
        "max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        more &&
          "[mask-image:linear-gradient(to_right,black_calc(100%-40px),transparent)]",
      )}
    >
      <Tabs
        value={value}
        onValueChange={(next) => {
          const option = options.find((o) => o.value === next);
          if (option) onChange(option.value);
        }}
      >
        <TabsList
          aria-label={ariaLabel}
          className="relative rounded-full has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50"
        >
          {/* Posição e largura da opção ativa vêm da Base UI em variáveis CSS. */}
          <TabsPrimitive.Indicator
            renderBeforeHydration
            className="segmented-indicator absolute top-(--active-tab-top) left-(--active-tab-left) h-(--active-tab-height) w-(--active-tab-width) rounded-full bg-primary transition-[left,width] duration-slow ease-out motion-reduce:transition-none"
          />
          {options.map((o) => {
            const trigger = (
              <TabsTrigger
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                className="z-10 rounded-full px-3.5 data-active:bg-transparent data-active:text-primary-foreground data-active:shadow-none! focus-visible:border-transparent! focus-visible:ring-0! focus-visible:outline-none!"
              >
                {o.icon ? (
                  <>
                    <Icon name={o.icon} className="size-4" />
                    <span className="sr-only">{o.label}</span>
                  </>
                ) : (
                  o.label
                )}
              </TabsTrigger>
            );
            // Um elemento desabilitado não recebe o mouse: o tooltip fica no
            // invólucro. Sem atraso, para a dica não passar despercebida.
            return o.hint ? (
              <Tooltip key={o.value}>
                <TooltipTrigger delay={0} render={<span tabIndex={0} />}>
                  {trigger}
                </TooltipTrigger>
                <TooltipContent>{o.hint}</TooltipContent>
              </Tooltip>
            ) : (
              trigger
            );
          })}
        </TabsList>
      </Tabs>
    </div>
  );
}
