import { getTranslations } from "next-intl/server";
import type { StatsWindow } from "@/domain/stats/window";
import { windowLabel } from "./bucket-label";
import {
  StatsPeriodNav,
  StatsRangeSelect,
  type StatsControlsLabels,
} from "./stats-controls";

// Textos dos controles das Estatísticas (resumo e detalhe).
export async function statsControlsLabels(): Promise<StatsControlsLabels> {
  const t = await getTranslations("Stats");
  return {
    period: t("period"),
    ranges: {
      week: t("range.week"),
      month: t("range.month"),
      year: t("range.year"),
      all: t("range.all"),
    },
    filter: t("filter"),
    includeImported: t("includeImported"),
  };
}

// Seletor de período e setas do período anterior e seguinte, iguais no resumo
// e no detalhe. `path` é a rota atual, para as setas ficarem na mesma tela.
export async function StatsToolbar({
  path,
  window,
  back,
}: {
  path: string;
  window: StatsWindow;
  // Quantos períodos para trás (0 = atual).
  back: number;
}) {
  const t = await getTranslations("Stats");
  const labels = await statsControlsLabels();
  const { range } = window;
  const href = (offset: number) =>
    `${path}?${new URLSearchParams({
      periodo: range,
      ...(offset > 0 ? { deslocamento: String(offset) } : {}),
    })}`;
  return (
    <div className="flex flex-col items-center gap-2 md:flex-row md:justify-between md:gap-x-4">
      <div className="w-full md:max-w-sm">
        <StatsRangeSelect value={range} labels={labels} />
      </div>
      {range !== "all" && window.from && window.to ? (
        <StatsPeriodNav
          label={windowLabel(range, window.from, window.to)}
          previousHref={href(back + 1)}
          nextHref={back > 0 ? href(back - 1) : null}
          previousAria={t(`previousAria.${range}`)}
          nextAria={t(`nextAria.${range}`)}
        />
      ) : null}
    </div>
  );
}
