"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { setIncludeImported } from "@/app/_stats/actions";
import { ActiveFilterChips } from "@/components/catalog/active-filter-chips";
import { FilterButton } from "@/components/catalog/filter-button";
import { Icon } from "@/components/icon";
import { SegmentedControl } from "@/components/segmented-control";
import { IconButton } from "@/components/ui/icon-button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { STATS_RANGES, type StatsRange } from "@/domain/stats/values";

export type StatsControlsLabels = {
  period: string;
  ranges: Record<StatsRange, string>;
  filter: string;
  includeImported: string;
};

// Seletor Semana, Mês, Ano e Tudo (vai na URL: `?periodo=`, dá para voltar e
// compartilhar a vista).
export function StatsRangeSelect({
  value,
  labels,
}: {
  value: StatsRange;
  labels: StatsControlsLabels;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, startTransition] = useTransition();
  return (
    <SegmentedControl
      fill
      value={value}
      ariaLabel={labels.period}
      options={STATS_RANGES.map((r) => ({ value: r, label: labels.ranges[r] }))}
      onChange={(next) => {
        const query = new URLSearchParams(params);
        query.set("periodo", next);
        // Trocar de período volta ao atual.
        query.delete("deslocamento");
        startTransition(() => router.replace(`${pathname}?${query}`));
      }}
    />
  );
}

// Filtro do cabeçalho no padrão único (`FilterButton`), que abre um popover com
// o interruptor "Incluir importados": um ajuste binário que vale na hora, então
// interruptor (HIG) e não item de menu com marca. Ligado por padrão, desligado
// conta como um filtro ativo. A escolha vai para um cookie deste aparelho.
export function StatsFilterMenu({
  includeImported,
  labels,
}: {
  includeImported: boolean;
  labels: Pick<StatsControlsLabels, "filter" | "includeImported">;
}) {
  const [, startTransition] = useTransition();
  const [checked, setChecked] = useOptimistic(includeImported);
  return (
    <Popover>
      <PopoverTrigger
        render={<FilterButton label={labels.filter} count={checked ? 0 : 1} />}
      />
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-72 max-w-[calc(100vw-1rem)] p-0"
      >
        <label className="flex min-h-touch cursor-pointer items-center justify-between gap-4 px-4 py-3 text-sm">
          {labels.includeImported}
          <Switch
            checked={checked}
            onCheckedChange={(next) =>
              startTransition(async () => {
                setChecked(next);
                await setIncludeImported(next);
              })
            }
          />
        </label>
      </PopoverContent>
    </Popover>
  );
}

// Filtro ativo à vista, no mesmo chip do Descobrir: "Sem importados" com "×",
// que volta a incluir os importados. Só é desenhado com o interruptor desligado.
export function StatsImportedChip({
  labels,
}: {
  labels: { group: string; chip: string; remove: string };
}) {
  const [, startTransition] = useTransition();
  const [removed, setRemoved] = useOptimistic(false);
  return (
    <ActiveFilterChips
      label={labels.group}
      chips={
        removed
          ? []
          : [
              {
                key: "imported",
                label: labels.chip,
                removeLabel: labels.remove,
              },
            ]
      }
      onRemove={() =>
        startTransition(async () => {
          setRemoved(true);
          await setIncludeImported(true);
        })
      }
    />
  );
}

// Navegador de períodos ("< dezembro de 2026 >"): setas para o anterior e o
// seguinte, esta desligada no período atual. São links (`?deslocamento=N`, N
// períodos para trás), então funcionam sem JavaScript e dão para compartilhar.
export function StatsPeriodNav({
  label,
  previousHref,
  nextHref,
  previousAria,
  nextAria,
}: {
  label: string;
  previousHref: string;
  // Nulo no período atual (não há futuro).
  nextHref: string | null;
  previousAria: string;
  nextAria: string;
}) {
  return (
    <div className="flex items-center gap-1">
      <IconButton
        size="sm"
        aria-label={previousAria}
        render={<Link href={previousHref} replace />}
        nativeButton={false}
      >
        <Icon name="chevronBack" />
      </IconButton>
      <p className="min-w-0 px-1 text-sm font-medium" aria-live="polite">
        {label}
      </p>
      {nextHref ? (
        <IconButton
          size="sm"
          aria-label={nextAria}
          render={<Link href={nextHref} replace />}
          nativeButton={false}
        >
          <Icon name="chevronForward" />
        </IconButton>
      ) : (
        <IconButton size="sm" aria-label={nextAria} disabled>
          <Icon name="chevronForward" />
        </IconButton>
      )}
    </div>
  );
}
