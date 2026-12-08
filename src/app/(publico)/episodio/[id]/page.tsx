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
import { getLibraryState } from "@/app/_library/state";
import { WatchSlot } from "@/app/_library/watch-slot";
import { RatingSlot } from "@/app/_ratings/rating-slot";
import { BackLink } from "@/components/back-link";
import { SeasonEpisodeList } from "@/components/episode/season-episode-list";
import { SeasonStrip } from "@/components/episode/season-strip";
import { LoadingRegion } from "@/components/loading/loading-region";
import { EpisodeSkeleton } from "@/components/loading/episode-skeleton";
import { LocalDate } from "@/components/local-date";
import { PageHeader } from "@/components/page-header";
import { RatingAverage } from "@/components/rating-average";
import { SectionHeader } from "@/components/section-header";
import { textLinkVariants } from "@/components/text-link";
import { Card } from "@/components/ui/card";
import { ListGroup } from "@/components/ui/list-group";
import { ListRow } from "@/components/ui/list-row";
import type { EpisodeNeighbor } from "@/domain/episode/ports";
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
  const watched = view.user?.watched ?? false;
  const details = [name, view.runtime ? `${view.runtime} min` : null].filter(
    Boolean,
  );

  return (
    <article className="flex flex-col gap-6">
      {/* Cabeçalho da tela (aprovado nos exemplos visuais): bloco em degradê
          com o voltar em ícone, a série e a temporada, o número do episódio
          em destaque e o nome com a duração, tudo centralizado. */}
      <Card variant="highlight" padding="lg" className="relative">
        <div className="absolute top-3 left-3">
          <BackLink fallbackHref={titleHref} />
        </div>
        <header className="flex flex-col items-center gap-1 pt-10 text-center">
          <p className="text-sm text-muted-foreground">
            <Link href={titleHref} className={textLinkVariants()}>
              {view.title.title}
            </Link>
            {" · "}
            {view.seasonNumber === 0
              ? t("special")
              : t("season", { number: view.seasonNumber })}
          </p>
          <h1 className="text-page-title break-words">
            {t("unnamed", { episode: view.episodeNumber })}
          </h1>
          <p className="text-sm text-muted-foreground break-words">
            {details.join(" · ")}
          </p>
        </header>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6">
          <Suspense fallback={null}>
            <SeasonProgress
              titleId={view.title.id}
              seasonNumber={view.seasonNumber}
              currentId={view.id}
            />
          </Suspense>

          <div className="flex flex-col gap-3">
            <Suspense fallback={null}>
              <WatchSlot
                layout="page"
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
            {view.airDate ? (
              <p className="text-center text-xs text-muted-foreground">
                {t("airDate")} <LocalDate value={view.airDate} />
              </p>
            ) : null}
          </div>

          {/* Reações e voto no personagem (#614/#615): encaixe futuro. */}
          <EpisodeReactionsSlot episodeId={view.id} watched={watched} />

          <Suspense fallback={null}>
            <RatingSlot titleId={view.title.id} episodeId={view.id} showLabel />
          </Suspense>
          {view.average ? <RatingAverage average={view.average} /> : null}

          <section className="flex flex-col gap-2" aria-labelledby="sinopse">
            <SectionHeader id="sinopse" title={t("overview")} />
            <p className={cn(!view.overview && "text-muted-foreground")}>
              {view.overview ?? t("noOverview")}
            </p>
          </section>

          {view.previous || view.next ? (
            <nav aria-label={t("navLabel")}>
              <ListGroup render={<ul />}>
                {view.previous ? (
                  <li>
                    <NeighborRow
                      neighbor={view.previous}
                      label={t("previous")}
                    />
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
        </div>

        {/* Desktop: a temporada ao lado, com o episódio atual em destaque. */}
        <aside className="hidden lg:block">
          <Suspense fallback={null}>
            <SeasonSidebar
              titleId={view.title.id}
              seasonNumber={view.seasonNumber}
              currentId={view.id}
            />
          </Suspense>
        </aside>
      </div>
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

// Episódios da temporada e quais o usuário já viu (visitante: nenhum).
async function loadSeason(titleId: string, seasonNumber: number) {
  const [result, library] = await Promise.all([
    listTitleEpisodes(titleId),
    getLibraryState(titleId),
  ]);
  const list = result.ok ? (result.value[seasonNumber] ?? []) : [];
  const watchedIds =
    library.kind === "ok"
      ? new Set(
          library.state.watched.flatMap((w) =>
            w.episodeId ? [w.episodeId] : [],
          ),
        )
      : null;
  return { list, watchedIds };
}

async function SeasonProgress({
  titleId,
  seasonNumber,
  currentId,
}: {
  titleId: string;
  seasonNumber: number;
  currentId: string;
}) {
  const { list, watchedIds } = await loadSeason(titleId, seasonNumber);
  if (list.length < 2) return null;
  const t = await getTranslations("Episode");
  const watchedCount = watchedIds
    ? list.filter((e) => watchedIds.has(e.id)).length
    : 0;
  return (
    <div className="flex flex-col gap-1">
      <SeasonStrip
        ariaLabel={t("seasonStrip")}
        currentId={currentId}
        items={list.map((e) => ({
          id: e.id,
          watched: watchedIds?.has(e.id) ?? false,
          label: t("stripItem", {
            episode: e.episodeNumber,
            name: e.name ?? t("unnamed", { episode: e.episodeNumber }),
          }),
        }))}
      />
      {watchedIds ? (
        <p className="text-center text-xs text-muted-foreground">
          {t("seasonProgress", { watched: watchedCount, total: list.length })}
        </p>
      ) : null}
    </div>
  );
}

async function SeasonSidebar({
  titleId,
  seasonNumber,
  currentId,
}: {
  titleId: string;
  seasonNumber: number;
  currentId: string;
}) {
  const { list, watchedIds } = await loadSeason(titleId, seasonNumber);
  if (list.length < 2) return null;
  const t = await getTranslations("Episode");
  return (
    <SeasonEpisodeList
      ariaLabel={t("seasonList")}
      watchedLabel={t("watched")}
      currentId={currentId}
      items={list.map((e) => ({
        id: e.id,
        episodeNumber: e.episodeNumber,
        name: e.name ?? t("unnamed", { episode: e.episodeNumber }),
        runtime: e.runtime ? `${e.runtime} min` : null,
        watched: watchedIds?.has(e.id) ?? false,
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
