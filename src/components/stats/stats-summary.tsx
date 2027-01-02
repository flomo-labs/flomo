import { getTranslations } from "next-intl/server";
import type { LibraryStatus } from "@/domain/library/values";
import type {
  StatsCountCard,
  StatsDelta,
  StatsSummaryView,
} from "@/domain/stats/summary-view";
import { BarChart, type BarSeries } from "./bar-chart";
import { ChartLegend } from "./chart-legend";
import { axisLabel, bucketFullLabel } from "./bucket-label";
import type { ChartTone } from "./chart-tones";
import { MetricCard, type MetricDelta } from "./metric-card";
import { watchedTimeHeadline } from "./watched-time-label";
import { StackedBar, StackedBarLegend } from "./stacked-bar";
import { StatsImportedChip } from "./stats-controls";

// Verde só em "Concluído" (design system).
const LIBRARY_TONES: Record<LibraryStatus, ChartTone> = {
  watching: "primary",
  watchlist: "info",
  paused: "warning",
  watched: "success",
  dropped: "muted",
};
const LIBRARY_ORDER: readonly LibraryStatus[] = [
  "watching",
  "watchlist",
  "paused",
  "watched",
  "dropped",
];

// Resumo das Estatísticas (#564): um cartão por assunto, com a janela e o
// interruptor de importados já aplicados em `view`. Cada cartão é só leitura
// (o rótulo abre o detalhe, #860). Cartões de Episódios e Filmes são separados.
export async function StatsSummary({
  view,
  query,
}: {
  view: StatsSummaryView;
  // Período e deslocamento atuais ("periodo=month&deslocamento=1"), levados
  // ao detalhe para abrir na mesma janela.
  query: string;
}) {
  const t = await getTranslations("Stats");
  const nf = new Intl.NumberFormat("pt-BR");
  const detail = (block: string, name: string) => ({
    href: `/estatisticas/${block}?${query}`,
    linkLabel: t("detailLink", { name }),
  });
  const { range, bucket } = view.window;
  const previous = range === "all" ? null : t(`previousLabel.${range}`);
  // A frase diz com o que se compara ("42% a menos que o ano anterior"), tanto
  // na tela quanto para o leitor de tela.
  const toDelta = (d: StatsDelta | null): MetricDelta | undefined => {
    if (!d || !previous) return undefined;
    const sentence =
      d.direction === "flat"
        ? t("deltaSame", {
            previous: t(`previousSame.${range as "week" | "month" | "year"}`),
          })
        : t(d.direction === "up" ? "deltaMore" : "deltaLess", {
            percent: nf.format(d.percent),
            previous,
          });
    return { text: sentence, direction: d.direction, srText: sentence };
  };

  const tp = await getTranslations("Profile");
  const time = watchedTimeHeadline(view.time.minutes, nf, (p) =>
    tp("timeUnit", p),
  );
  const countSeries = (card: StatsCountCard): BarSeries[] => [
    { key: "app", label: t("app"), tone: "primary" },
    ...(card.buckets.some((b) => b.imported > 0)
      ? [{ key: "imported", label: t("imported"), tone: "imported" as const }]
      : []),
  ];
  const countBars = (card: StatsCountCard) =>
    card.buckets.map((b, i) => ({
      id: b.start,
      label: bucketFullLabel(b.start, bucket),
      axisLabel: axisLabel(b.start, bucket, i, card.buckets.length),
      values: { app: b.app, imported: b.imported },
    }));
  const countCard = (
    key: "episodes" | "movies",
    block: string,
    card: StatsCountCard,
    unit: string,
  ) => (
    <MetricCard
      label={t(key)}
      value={nf.format(card.count)}
      unit={unit}
      delta={toDelta(card.delta)}
      {...detail(block, t(key))}
      footer={
        countSeries(card).length > 1 ? (
          <ChartLegend items={countSeries(card)} />
        ) : null
      }
    >
      <BarChart
        compact
        showLegend={false}
        bars={countBars(card)}
        series={countSeries(card)}
        ariaLabel={t("countSeriesLabel", {
          name: t(key),
          bucket: t(`bucket.${bucket}`),
        })}
        labelHeader={t("bucketColumn")}
      />
    </MetricCard>
  );

  const { ratings, library } = view;
  const librarySegments = LIBRARY_ORDER.map((status) => ({
    key: status,
    label: t(`libraryStatus.${status}`),
    value: library.byStatus[status],
    tone: LIBRARY_TONES[status],
  }));
  const stars = (halfStars: number) => halfStars / 2;
  return (
    <div className="flex flex-col gap-3">
      {view.includeImported ? null : (
        <StatsImportedChip
          labels={{
            group: t("activeFilters"),
            chip: t("noImportedChip"),
            remove: t("removeFilter", { name: t("noImportedChip") }),
          }}
        />
      )}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <MetricCard
          label={t("time")}
          value={time.head}
          unit={time.tail}
          delta={toDelta(view.time.delta)}
          {...detail("tempo", t("time"))}
          className="md:col-span-2"
        >
          <BarChart
            compact
            showLegend={false}
            bars={view.time.buckets.map((b, i) => ({
              id: b.start,
              label: bucketFullLabel(b.start, bucket),
              axisLabel: axisLabel(
                b.start,
                bucket,
                i,
                view.time.buckets.length,
              ),
              values: { total: b.value },
            }))}
            series={[
              { key: "total", label: t("minutesColumn"), tone: "primary" },
            ]}
            ariaLabel={t("timeSeries", { bucket: t(`bucket.${bucket}`) })}
            labelHeader={t("bucketColumn")}
          />
        </MetricCard>
        {countCard(
          "episodes",
          "episodios",
          view.episodes,
          t("episodesUnit", { count: view.episodes.count }),
        )}
        {countCard(
          "movies",
          "filmes",
          view.movies,
          t("moviesUnit", { count: view.movies.count }),
        )}
        <MetricCard
          label={t("ratings")}
          value={
            ratings.average === null
              ? "–"
              : new Intl.NumberFormat("pt-BR", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                }).format(ratings.average)
          }
          unit={
            ratings.average === null
              ? t("ratingsEmpty")
              : `de 5 · ${t("ratingsAverage", { count: ratings.count })}`
          }
          {...detail("notas", t("ratings"))}
        >
          <BarChart
            compact
            bars={ratings.distribution.map((total, i) => ({
              id: String(i + 1),
              label: t("ratingsStars", { stars: stars(i + 1) }),
              // Rótulo só nas estrelas inteiras, para caber em 320 px.
              axisLabel: (i + 1) % 2 === 0 ? String(stars(i + 1)) : undefined,
              values: { total },
            }))}
            series={[
              { key: "total", label: t("ratingsValueColumn"), tone: "primary" },
            ]}
            ariaLabel={t("ratingsChart")}
            labelHeader={t("ratingsLabelColumn")}
          />
        </MetricCard>
        <MetricCard
          label={t("library")}
          value={nf.format(library.total)}
          unit={t("libraryUnit", { count: library.total })}
          footer={
            <StackedBarLegend
              segments={librarySegments}
              formatValue={(v) => nf.format(v)}
            />
          }
        >
          <StackedBar
            showLegend={false}
            segments={librarySegments}
            ariaLabel={t("libraryChart")}
            labelHeader={t("libraryLabelColumn")}
            valueHeader={t("libraryValueColumn")}
            formatValue={(v) => nf.format(v)}
          />
        </MetricCard>
      </div>
      {view.undated > 0 || range === "all" ? (
        <p className="text-sm text-muted-foreground">
          {range === "all"
            ? t("undatedAllNote")
            : t("undatedNote", { count: view.undated })}
        </p>
      ) : null}
    </div>
  );
}
