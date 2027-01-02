"use client";

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { Icon, type IconName } from "@/components/icon";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type Option<T extends string> = {
  value: T;
  label: string;
  // Opção desabilitada; com `hint`, uma dica explica o motivo.
  disabled?: boolean;
  hint?: string;
  // Com ícone, só ele aparece e o `label` vira o nome para o leitor de tela.
  icon?: IconName;
  // Por extenso, mas abaixo de 360px só este ícone, para caber na linha.
  narrowIcon?: IconName;
};

// Troca de visão em pílula (filtro de lista vai no `FilterMenu`): trilha cinza arredondada, opção ativa numa
// pílula neutra (o magenta fica para ação). A pílula é um indicador que desliza até a
// opção escolhida (sem animação com `prefers-reduced-motion`). O foco do
// teclado aparece como anel na trilha, não na opção: o anel da opção ocuparia
// a folga de 3px entre a pílula e a trilha. A escolha vive
// em quem usa (estado da tela), este componente só desenha e avisa a troca.
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  fill = false,
  tall = false,
}: {
  value: T;
  onChange: (value: T) => void;
  options: readonly Option<T>[];
  ariaLabel: string;
  // Ocupa a largura toda, com as opções em partes iguais (as visões de uma tela).
  fill?: boolean;
  // 40px no computador, a altura do botão redondo ao lado.
  tall?: boolean;
}) {
  return (
    <Tabs
      value={value}
      className={cn(fill && "w-full")}
      onValueChange={(next) => {
        const option = options.find((o) => o.value === next);
        if (option) onChange(option.value);
      }}
    >
      <TabsList
        aria-label={ariaLabel}
        className={cn(
          "relative rounded-full bg-field-fill has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
          fill && "w-full",
          tall && "group-data-horizontal/tabs:h-control-lg",
        )}
      >
        {/* Posição e largura da opção ativa vêm da Base UI em variáveis CSS. */}
        <TabsPrimitive.Indicator
          renderBeforeHydration
          className="segmented-indicator absolute top-(--active-tab-top) left-(--active-tab-left) h-(--active-tab-height) w-(--active-tab-width) rounded-full bg-segment-thumb shadow-elevation-1 transition-[left,width] duration-slow ease-out motion-reduce:transition-none"
        />
        {options.map((o) => {
          const trigger = (
            <TabsTrigger
              key={o.value}
              value={o.value}
              disabled={o.disabled}
              className="z-10 rounded-full px-4 data-active:bg-transparent data-active:font-semibold data-active:text-foreground data-active:shadow-none! focus-visible:border-transparent! focus-visible:ring-0! focus-visible:outline-none!"
            >
              {o.icon ? (
                <>
                  <Icon name={o.icon} className="size-4" />
                  <span className="sr-only">{o.label}</span>
                </>
              ) : o.narrowIcon ? (
                <>
                  <Icon
                    name={o.narrowIcon}
                    className="size-4 min-[360px]:hidden"
                  />
                  <span className="max-[359px]:sr-only">{o.label}</span>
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
  );
}
