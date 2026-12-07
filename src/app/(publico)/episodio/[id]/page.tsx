import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache, Suspense } from "react";
import { getCurrentUser } from "@/app/_auth/session";
import { listTitleEpisodes } from "@/app/_catalog/gateway";
import { CommentLabelsProvider } from "@/app/_comments/comment-labels-context";
import { getCommentLabels } from "@/app/_comments/labels";
import { ScopedCommentBlock } from "@/app/_comments/scoped-comment-block";
import { commentsFor, getMyComments } from "@/app/_comments/state";
import { EpisodeReactionsSlot } from "@/app/_episode/episode-reactions-slot";
import { loadEpisode } from "@/app/_episode/queries";
import { WatchSlot } from "@/app/_library/watch-slot";
import { RatingSlot } from "@/app/_ratings/rating-slot";
import { BackLink } from "@/components/back-link";
import { EpisodeStatusRow } from "@/components/episode/episode-status-row";
import { SeasonStrip } from "@/components/episode/season-strip";
import { LoadingRegion } from "@/components/loading/loading-region";
import { EpisodeSkeleton } from "@/components/loading/episode-skeleton";
import { LocalDate } from "@/components/local-date";
import { PageHeader } from "@/components/page-header";
import { RatingAverage } from "@/components/rating-average";
import { SectionHeader } from "@/components/section-header";
import { textLinkVariants } from "@/components/text-link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ListGroup } from "@/components/ui/list-group";
import { ListRow } from "@/components/ui/list-row";
import type { EpisodeNeighbor } from "@/domain/episode/ports";
import { watchDateLabel } from "@/lib/watch-date-label";
import { cn } from "@/lib/utils";

// Metadados e página leem o mesmo episódio: uma leitura por requisição.
const getEpisode = cache(async (id: string) =>
  loadEpisode(await getCurrentUser(), id),
);

export async function generateMetadata({
  params,
}: PageProps<"/episodio/[id]">): Promise<Metadata> {
  const { id } = await params;
  const t = await getTranslations("Episode");
  const result = await getEpisode(id);
  if (result.status !== "ok")
    return { title: `${t("notFound")} · Flomo`, robots: { index: false } };
  const { view } = result;
  const name = view.name ?? t("unnamed", { episode: view.episodeNumber });
  return {
    title: `${name} · ${view.title.title} · Flomo`,
    description: view.overview ?? t("metaDescription"),
  };
}

export default function EpisodePage({ params }: PageProps<"/episodio/[id]">) {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <EpisodeSkeleton />
        </LoadingRegion>
      }
    >
      <EpisodeContent params={params} />
    </Suspense>
  );
}

async function EpisodeContent({
  params,
}: Pick<PageProps<"/episodio/[id]">, "params">) {
  const { id } = await params;
  const result = await getEpisode(id);
  if (result.status === "not-found") notFound();
  const t = await getTranslations("Episode");
  if (result.status === "error") {
    return (
      <div className="flex flex-col items-start gap-3">
        <PageHeader
          title={t("unavailable")}
          description={t("unavailableHint")}
        />
      </div>
    );
  }

  const { view } = result;
  const name = view.name ?? t("unnamed", { episode: view.episodeNumber });
  const titleHref = `/titulo/${view.title.id}?temporada=${view.seasonNumber}`;
  const loginHref = `/entrar?next=${encodeURIComponent(`/episodio/${view.id}`)}`;
  const latest = view.user?.records[0];

  return (
    <article className="flex flex-col gap-6">
      <PageHeader
        back={<BackLink fallbackHref={titleHref} />}
        title={name}
        description={
          <>
            <Link href={titleHref} className={textLinkVariants()}>
              {view.title.title}
            </Link>
            {" · "}
            {t("position", {
              season: view.seasonNumber,
              episode: view.episodeNumber,
            })}
          </>
        }
      />

      <Card className="flex flex-col gap-3">
        <EpisodeStatusRow
          watched={view.user?.watched ?? false}
          statusLabel={
            view.user?.watched ? t("watchedNoDate") : t("notWatched")
          }
          dateLabel={
            latest
              ? t("watchedOn", {
                  date: watchDateLabel(latest.watchedAt, latest.precision),
                })
              : undefined
          }
          action={
            <Suspense fallback={null}>
              <WatchSlot
                kind="episode"
                titleId={view.title.id}
                episodeId={view.id}
                releaseDate={view.airDate}
                position={{
                  seasonNumber: view.seasonNumber,
                  episodeNumber: view.episodeNumber,
                }}
                hasAirDate={Boolean(view.airDate)}
                loginHref={loginHref}
              />
            </Suspense>
          }
        />
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 empty:hidden">
          <Suspense fallback={null}>
            <RatingSlot titleId={view.title.id} episodeId={view.id} />
          </Suspense>
        </div>
        {view.average ? <RatingAverage average={view.average} /> : null}
        {view.airDate || view.runtime ? (
          <p className="text-xs text-muted-foreground">
            {view.airDate ? (
              <>
                {t("airDate")} <LocalDate value={view.airDate} />
              </>
            ) : null}
            {view.airDate && view.runtime ? " · " : null}
            {view.runtime ? `${view.runtime} min` : null}
          </p>
        ) : null}
      </Card>

      {/* Reações e voto no personagem (#614/#615): encaixe futuro. */}
      <EpisodeReactionsSlot
        episodeId={view.id}
        watched={view.user?.watched ?? false}
      />

      <section className="flex flex-col gap-2" aria-labelledby="sinopse">
        <SectionHeader id="sinopse" title={t("overview")} />
        <p className={cn(!view.overview && "text-muted-foreground")}>
          {view.overview ?? t("noOverview")}
        </p>
      </section>

      <Suspense fallback={null}>
        <SeasonStripSection
          titleId={view.title.id}
          seasonNumber={view.seasonNumber}
          currentId={view.id}
        />
      </Suspense>

      {view.previous || view.next ? (
        <nav aria-label={t("navLabel")}>
          <ListGroup render={<ul />}>
            {view.previous ? (
              <li>
                <NeighborRow neighbor={view.previous} label={t("previous")} />
              </li>
            ) : null}
            {view.next ? (
              <li>
                <NeighborRow neighbor={view.next} label={t("next")} />
              </li>
            ) : null}
          </ListGroup>
        </nav>
      ) : null}

      <Suspense fallback={null}>
        <EpisodeComments
          titleId={view.title.id}
          episodeId={view.id}
          loginHref={loginHref}
        />
      </Suspense>

      <Button
        variant="outline"
        className="self-start"
        render={<Link href={`/titulo/${view.title.id}`} />}
        nativeButton={false}
      >
        {t("backToTitle")}
      </Button>
    </article>
  );
}

async function NeighborRow({
  neighbor,
  label,
}: {
  neighbor: EpisodeNeighbor;
  label: string;
}) {
  const t = await getTranslations("Episode");
  const name =
    neighbor.name ?? t("unnamed", { episode: neighbor.episodeNumber });
  return (
    <ListRow
      render={<Link href={`/episodio/${neighbor.id}`} />}
      interactive
      chevron
      title={name}
      description={`${label} · ${t("position", {
        season: neighbor.seasonNumber,
        episode: neighbor.episodeNumber,
      })}`}
    />
  );
}

async function SeasonStripSection({
  titleId,
  seasonNumber,
  currentId,
}: {
  titleId: string;
  seasonNumber: number;
  currentId: string;
}) {
  const result = await listTitleEpisodes(titleId);
  const list = result.ok ? (result.value[seasonNumber] ?? []) : [];
  if (list.length < 2) return null;
  const t = await getTranslations("Episode");
  return (
    <SeasonStrip
      ariaLabel={t("seasonStrip")}
      currentId={currentId}
      items={list.map((e) => ({
        id: e.id,
        episodeNumber: e.episodeNumber,
        label: t("stripItem", {
          episode: e.episodeNumber,
          name: e.name ?? t("unnamed", { episode: e.episodeNumber }),
        }),
      }))}
    />
  );
}

async function EpisodeComments({
  titleId,
  episodeId,
  loginHref,
}: {
  titleId: string;
  episodeId: string;
  loginHref: string;
}) {
  const [t, labels, view] = await Promise.all([
    getTranslations("Comments"),
    getCommentLabels(),
    getMyComments(titleId),
  ]);
  return (
    <section className="flex flex-col gap-4" aria-labelledby="comentarios">
      <SectionHeader id="comentarios" title={t("title")} />
      {view.kind === "anonymous" ? (
        <p>
          <Link href={loginHref} className={textLinkVariants()}>
            {t("login")}
          </Link>
        </p>
      ) : view.kind === "unavailable" ? (
        <p className="text-muted-foreground">{t("unavailable")}</p>
      ) : (
        <CommentLabelsProvider labels={labels}>
          <ScopedCommentBlock
            scope={{ titleId, episodeId }}
            own={commentsFor(view.comments, { episodeId })}
          />
        </CommentLabelsProvider>
      )}
    </section>
  );
}
