import { getTranslations } from "next-intl/server";
import type { StatsDelta } from "@/domain/stats/summary-view";
import type { StatsDetailView } from "@/domain/stats/detail-view";
import { Card } from "@/components/ui/card";
import { BarChart, type BarSeries } from "./bar-chart";
import { HorizontalBarChart } from "./horizontal-bar-chart";
import { bucketFullLabel, bucketShortLabel } from "./bucket-label";
import { ChartLegend } from "./chart-legend";
import { GenreList } from "./genre-list";
import { MetricCard, type MetricDelta } from "./metric-card";
import { watchedTimeLabel } from "./watched-time-label";

// Detalhe de um bloco das Estatísticas (#860): barras por período com a
// variação, média por dia, gêneros e notas do tipo. Reaproveita o cartão e os
// gráficos do resumo, só que maiores, com a tabela para leitor de tela.
export async function StatsDetail({ view }: { view: StatsDetailView }) {
  const t = await getTranslations("Stats");
  const tp = await getTranslations("Profile");
  const nf = new Intl.NumberFormat("pt-BR");
  const nf1 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
  const { range, bucket } = view.window;
  const { block } = view;
  const previous = range === "all" ? null : t(`previousLabel.${range}`);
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

  const series: BarSeries[] = [
    { key: "app", label: t("app"), tone: "primary" },
    ...(view.hasImportedBuckets
      ? [{ key: "imported", label: t("imported"), tone: "imported" as const }]
      : []),
  ];
  const unitLabel =
    block === "tempo"
      ? null
      : t(block === "filmes" ? "moviesUnit" : "episodesUnit", {
          count: view.total ?? 0,
        });
  const heroTime =
    block === "tempo" && view.total !== null
      ? watchedTimeLabel(view.total, nf, (p) => tp("timeUnit", p))
      : null;
  const perDayText =
    view.perDay === null
      ? null
      : block === "tempo"
        ? (() => {
            const l = watchedTimeLabel(Math.round(view.perDay), nf, (p) =>
              tp("timeUnit", p),
            );
            return `${l.value} ${l.unit}`;
          })()
        : nf1.format(view.perDay);
  const blockLabel = t(
    block === "tempo" ? "time" : block === "filmes" ? "movies" : "episodes",
  );
  const periodBars = view.buckets.map((b) => ({
    id: b.start,
    label: bucketFullLabel(b.start, bucket),
    // Rótulo curto só quando cabe: dias de 5 em 5, o resto todos.
    axisLabel:
      bucket === "day" && view.buckets.length > 8
        ? Number(b.start.slice(8)) % 5 === 1
          ? bucketShortLabel(b.start, bucket)
          : undefined
        : bucket === "month"
          ? // Só a inicial: 12 nomes não cabem em 320 px.
            bucketShortLabel(b.start, bucket)
              .charAt(0)
              .toLocaleUpperCase("pt-BR")
          : bucketShortLabel(b.start, bucket),
    values: { app: b.app, imported: b.imported },
  }));
  const stars = (halfStars: number) => halfStars / 2;

  return (
    <div className="flex flex-col gap-3">
      {view.includeImported ? null : (
        <p className="text-sm text-muted-foreground">{t("noImportedNote")}</p>
      )}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {view.total !== null ? (
          <MetricCard
            className="md:col-span-2"
            label={blockLabel}
            value={heroTime ? heroTime.value : nf.format(view.total)}
            unit={heroTime ? heroTime.unit : unitLabel}
            delta={toDelta(view.delta)}
            aside={
              perDayText ? (
                <>
                  <p className="text-sm text-muted-foreground">{t("perDay")}</p>
                  <p className="text-3xl font-bold tabular-nums">
                    {perDayText}
                  </p>
                </>
              ) : undefined
            }
            footer={
              <div className="flex flex-col gap-2">
                {series.length > 1 ? <ChartLegend items={series} /> : null}
              </div>
            }
          >
            {range === "all" ? (
              <HorizontalBarChart
                bars={periodBars}
                series={series}
                formatValue={(v) =>
                  block === "tempo"
                    ? `${nf.format(Math.round(v / 60))} h`
                    : nf.format(v)
                }
                ariaLabel={t("countSeriesLabel", {
                  name: blockLabel,
                  bucket: t(`bucket.${bucket}`),
                })}
                labelHeader={t("bucketColumn")}
              />
            ) : (
              <BarChart
                showLegend={false}
                bars={periodBars}
                series={series}
                ariaLabel={t("countSeriesLabel", {
                  name: blockLabel,
                  bucket: t(`bucket.${bucket}`),
                })}
                labelHeader={t("bucketColumn")}
              />
            )}
          </MetricCard>
        ) : null}
        {view.genres.map((g) => (
          <Card
            key={String(g.isMovie)}
            padding="lg"
            className="flex flex-col gap-3"
          >
            <h2 className="text-sm text-muted-foreground">
              {t(g.isMovie ? "genresMovies" : "genresEpisodes")}
            </h2>
            {g.items.length > 0 ? (
              <GenreList items={g.items} formatValue={(v) => nf.format(v)} />
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("genresEmpty")}
              </p>
            )}
          </Card>
        ))}
        {view.ratings.map((r) => (
          <MetricCard
            key={String(r.isMovie)}
            className="row-span-1 grid-rows-[auto_1fr_auto]"
            label={t(r.isMovie ? "ratingsMovies" : "ratingsEpisodes")}
            value={
              r.average === null
                ? "–"
                : new Intl.NumberFormat("pt-BR", {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  }).format(r.average)
            }
            unit={
              r.average === null
                ? t("ratingsEmpty")
                : `★ · ${t("ratingsAverage", { count: r.count })}`
            }
          >
            <BarChart
              bars={r.distribution.map((total, i) => ({
                id: String(i + 1),
                label: t("ratingsStars", { stars: stars(i + 1) }),
                axisLabel: (i + 1) % 2 === 0 ? String(stars(i + 1)) : undefined,
                values: { total },
              }))}
              series={[
                {
                  key: "total",
                  label: t("ratingsValueColumn"),
                  tone: "primary",
                },
              ]}
              ariaLabel={t(
                r.isMovie ? "ratingsChartMovies" : "ratingsChartEpisodes",
              )}
              labelHeader={t("ratingsLabelColumn")}
            />
          </MetricCard>
        ))}
      </div>
      {view.undated > 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("undatedMore", { count: view.undated })}
        </p>
      ) : null}
    </div>
  );
}
