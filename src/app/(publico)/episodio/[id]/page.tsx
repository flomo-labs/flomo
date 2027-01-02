import { watchedInRound } from "@/domain/library/rounds";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache, Suspense } from "react";
import { getCurrentUser } from "@/app/_auth/session";
import { listTitleEpisodes } from "@/app/_catalog/gateway";
import { CommentBlock } from "@/app/_comments/comment-block";
import { getCommentLabels } from "@/app/_comments/labels";
import { FOCUS_PARAM } from "@/app/_comments/focus-param";
import {
  commentsFor,
  getFocusedComment,
  getMyComments,
} from "@/app/_comments/state";
import { EpisodeReactionsSlot } from "@/app/_episode/episode-reactions-slot";
import { loadEpisode } from "@/app/_episode/queries";
import { getOwnProfile } from "@/app/_profile/queries";
import { getLibraryState } from "@/app/_library/state";
import { WatchSlot } from "@/app/_library/watch-slot";
import { getRatingSummary } from "@/app/_ratings/state";
import { RatingSlot } from "@/app/_ratings/rating-slot";
import { BackLink } from "@/components/back-link";
import { CompactTitleBar } from "@/components/catalog/compact-title-bar";
import { HeroFrame } from "@/components/catalog/hero-frame";
import { EpisodeMenu } from "@/components/episode/episode-menu";
import { SeasonNavLinks } from "@/components/episode/season-nav-links";
import { SeasonEpisodeList } from "@/components/episode/season-episode-list";
import { LoadingRegion } from "@/components/loading/loading-region";
import { EpisodeSkeleton } from "@/components/loading/episode-skeleton";
import { ExpandableText } from "@/components/expandable-text";
import { LocalDate } from "@/components/local-date";
import { PageHeader } from "@/components/page-header";
import { getStoryShareLabels } from "@/components/story/story-share-labels";
import { RatingAverage } from "@/components/rating-average";
import { SeasonRatingChart } from "@/components/episode/season-rating-chart";
import { SectionHeader } from "@/components/section-header";
import { textLinkVariants } from "@/components/text-link";
import { Card } from "@/components/ui/card";
import { isProvisionalHandle } from "@/contracts/profile";
import { formatAverageStars } from "@/domain/rating/format";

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

export default function EpisodePage({
  params,
  searchParams,
}: PageProps<"/episodio/[id]">) {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <EpisodeSkeleton />
        </LoadingRegion>
      }
    >
      <EpisodeContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EpisodeContent({
  params,
  searchParams,
}: Pick<PageProps<"/episodio/[id]">, "params" | "searchParams">) {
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
  const titleHref = `/titulo/${view.title.id}?temporada=${view.seasonNumber}`;
  const loginHref = `/entrar?next=${encodeURIComponent(`/episodio/${view.id}`)}`;
  const watched = view.user?.watched ?? false;
  const storyLabels = watched ? await getStoryShareLabels() : undefined;
  const seasonLabel =
    view.seasonNumber === 0
      ? t("special")
      : t("season", { number: view.seasonNumber });
  const hasMeta = Boolean(view.airDate || view.runtime);

  const name = view.name ?? t("unnamed", { episode: view.episodeNumber });
  const menu = (
    <EpisodeMenu
      episodeId={view.id}
      titleHref={`/titulo/${view.title.id}`}
      hasRating={view.user?.halfStars != null}
      story={storyLabels}
      labels={{
        menu: t("menu"),
        removeRating: t("removeRating"),
        shareStory: t("shareStory"),
        openTitle: t("openTitle"),
        failed: t("menuFailed"),
      }}
    />
  );

  return (
    // Celular: uma coluna na ordem de `order-*`. Desktop: principal e lateral de
    // 22rem, como na tela do título. Os dois contêineres são `contents` no
    // celular, então os blocos entram na mesma coluna, com 12px entre cartões e
    // 24px antes de cada seção com título.
    <article className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-8">
      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
        <div className="order-1 lg:order-none">
          <HeroFrame
            backdropPath={view.stillPath}
            className="lg:min-h-80"
            topLeft={<BackLink fallbackHref={titleHref} />}
            topRight={menu}
          >
            <CompactTitleBar
              title={name}
              back={<BackLink fallbackHref={titleHref} />}
              menu={menu}
            />
            <header className="relative flex min-w-0 flex-col gap-1">
              <p className="text-sm font-semibold text-muted-foreground">
                <Link href={titleHref} className="hover:underline">
                  {view.title.title}
                </Link>
                {" · "}
                {seasonLabel}
                {view.name
                  ? ` · ${t("unnamed", { episode: view.episodeNumber })}`
                  : null}
              </p>
              <h1 className="text-page-title break-words">{name}</h1>
              {hasMeta ? (
                <p className="text-sm break-words text-muted-foreground">
                  {view.airDate ? (
                    <>
                      {t("airDate")} <LocalDate value={view.airDate} />
                    </>
                  ) : null}
                  {view.airDate && view.runtime ? " · " : null}
                  {view.runtime ? `${view.runtime} min` : null}
                </p>
              ) : null}
            </header>
          </HeroFrame>
        </div>

        {/* Anterior e próximo só no celular: no desktop a lista da temporada
            ao lado já leva a qualquer episódio. */}
        <div className="order-2 -my-2 empty:hidden lg:hidden">
          <Suspense fallback={<div className="min-h-touch" />}>
            <EpisodeNeighbors
              titleId={view.title.id}
              seasonNumber={view.seasonNumber}
              currentId={view.id}
            />
          </Suspense>
        </div>

        {/* Reações e voto no personagem favorito (#615): só depois de visto. */}
        <div className="order-5 empty:hidden lg:order-none">
          <Suspense fallback={null}>
            <EpisodeReactionsSlot
              episodeId={view.id}
              titleId={view.title.id}
              seasonNumber={view.seasonNumber}
              episodeNumber={view.episodeNumber}
              watched={watched}
            />
          </Suspense>
        </div>

        <section
          className="order-6 flex flex-col gap-2 max-lg:mt-3 lg:order-none"
          aria-labelledby="sinopse"
        >
          <SectionHeader id="sinopse" title={t("overview")} />
          {view.overview ? (
            <ExpandableText
              text={view.overview}
              moreLabel={t("seeMore")}
              lessLabel={t("seeLess")}
            />
          ) : (
            <p className="text-muted-foreground">{t("noOverview")}</p>
          )}
        </section>

        <div className="order-7 empty:hidden max-lg:mt-3 lg:order-none">
          <Suspense fallback={null}>
            <EpisodeComments
              titleId={view.title.id}
              episodeId={view.id}
              loginHref={loginHref}
              searchParams={searchParams}
            />
          </Suspense>
        </div>
      </div>

      {/* Desktop: marcar, notas e a temporada, com o episódio atual em
          destaque. */}
      <aside className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-3">
        <div className="order-3 flex flex-col gap-2 empty:hidden lg:order-none">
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
        </div>

        {/* Média do Flomo (#928, igual à tela do filme) e "Sua nota" logo
            abaixo. A nota do TMDB entra aqui quando o catálogo tiver a do
            episódio (o TMDB só dá a da série). */}
        <div className="order-4 grid grid-cols-1 gap-3 lg:order-none">
          <RatingAverage average={view.average} card />
          <Suspense fallback={null}>
            <RatingSlot
              titleId={view.title.id}
              episodeId={view.id}
              showLabel
              layout="page"
            />
          </Suspense>
        </div>

        <div className="hidden lg:mt-3 lg:block">
          <Suspense fallback={null}>
            <SeasonSidebar
              titleId={view.title.id}
              seasonNumber={view.seasonNumber}
              currentId={view.id}
            />
          </Suspense>
        </div>
      </aside>
    </article>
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
          watchedInRound(library.state).flatMap((w) =>
            w.episodeId ? [w.episodeId] : [],
          ),
        )
      : null;
  const seasons = result.ok
    ? Object.keys(result.value)
        .map(Number)
        .filter((n) => n > 0)
        .sort((x, y) => x - y)
    : [];
  const episodesOf = (n: number) => (result.ok ? (result.value[n] ?? []) : []);
  return { list, watchedIds, seasons, episodesOf };
}

// Episódio anterior e próximo. Na ponta da temporada, segue para a vizinha.
async function EpisodeNeighbors({
  titleId,
  seasonNumber,
  currentId,
}: {
  titleId: string;
  seasonNumber: number;
  currentId: string;
}) {
  const { list, seasons, episodesOf } = await loadSeason(titleId, seasonNumber);
  const t = await getTranslations("Episode");
  const index = list.findIndex((e) => e.id === currentId);
  if (index < 0) return null;
  const neighbor = (step: 1 | -1) => {
    const same = list[index + step];
    if (same) {
      return {
        href: `/episodio/${same.id}`,
        label: t("neighbor", { episode: same.episodeNumber }),
      };
    }
    // Especiais não entram na sequência das temporadas.
    if (seasonNumber === 0) return null;
    const season =
      step === 1
        ? seasons.find((n) => n > seasonNumber)
        : seasons.filter((n) => n < seasonNumber).at(-1);
    if (season === undefined) return null;
    const other = episodesOf(season).at(step === 1 ? 0 : -1);
    return other
      ? {
          href: `/episodio/${other.id}`,
          label: t("neighborSeason", {
            season,
            episode: other.episodeNumber,
          }),
        }
      : null;
  };
  return (
    <SeasonNavLinks
      ariaLabel={t("neighbors")}
      previous={neighbor(-1)}
      next={neighbor(1)}
    />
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
  const [{ list, watchedIds, seasons, episodesOf }, summary] =
    await Promise.all([
      loadSeason(titleId, seasonNumber),
      getRatingSummary(titleId),
    ]);
  if (list.length < 2) return null;
  const t = await getTranslations("Episode");
  const prevNumber = seasons.filter((n) => n < seasonNumber).at(-1);
  const nextNumber = seasons.find((n) => n > seasonNumber);
  const seasonLink = (
    n: number | undefined,
    key: "prevSeason" | "nextSeason",
  ) => {
    const id = n === undefined ? null : (episodesOf(n)[0]?.id ?? null);
    return n !== undefined && id
      ? { href: `/episodio/${id}`, label: t(key, { number: n }) }
      : null;
  };
  const label =
    seasonNumber === 0 ? t("special") : t("season", { number: seasonNumber });
  const progress = watchedIds
    ? t("sidebarProgress", {
        watched: list.filter((e) => watchedIds.has(e.id)).length,
        total: list.length,
      })
    : t("sidebarCount", { total: list.length });
  return (
    <div className="flex flex-col gap-3">
      <SeasonEpisodeList
        heading={`${label} · ${progress}`}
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
        footer={
          prevNumber !== undefined || nextNumber !== undefined ? (
            <SeasonNavLinks
              ariaLabel={t("seasonLinks")}
              previous={seasonLink(prevNumber, "prevSeason")}
              next={seasonLink(nextNumber, "nextSeason")}
            />
          ) : null
        }
      />
      <SeasonRatingChart
        heading={t("chartHeading")}
        ariaLabel={t("chartAria", { season: label })}
        currentId={currentId}
        points={list.map((e) => {
          const avg = summary?.byEpisode[e.id]?.average;
          const stars = avg === undefined ? null : avg / 2;
          return {
            id: e.id,
            episodeNumber: e.episodeNumber,
            stars,
            label:
              stars === null
                ? t("chartNoRating", { episode: e.episodeNumber })
                : t("chartPoint", {
                    episode: e.episodeNumber,
                    average: formatAverageStars(avg!),
                  }),
          };
        })}
      />
    </div>
  );
}

async function EpisodeComments({
  titleId,
  episodeId,
  loginHref,
  searchParams,
}: {
  titleId: string;
  episodeId: string;
  loginHref: string;
  searchParams: PageProps<"/episodio/[id]">["searchParams"];
}) {
  const user = await getCurrentUser();
  // Comentário pedido pelo link da atividade dos amigos (#747).
  const requested = (await searchParams)[FOCUS_PARAM];
  const focused =
    typeof requested === "string" ? await getFocusedComment(requested) : null;
  const [t, labels, view, profile] = await Promise.all([
    getTranslations("Comments"),
    getCommentLabels(),
    getMyComments(titleId),
    user ? getOwnProfile(user).catch(() => null) : null,
  ]);
  const handle =
    profile && !isProvisionalHandle(profile.handle) ? profile.handle : null;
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
        <Card>
          <CommentBlock
            scope={{ titleId, episodeId }}
            own={commentsFor(view.comments, { episodeId })}
            me={{
              handle,
              displayName: profile?.displayName ?? null,
              avatarUrl: profile?.avatarUrl ?? null,
            }}
            focus={focused?.episodeId === episodeId ? focused : undefined}
            labels={labels}
          />
        </Card>
      )}
    </section>
  );
}
