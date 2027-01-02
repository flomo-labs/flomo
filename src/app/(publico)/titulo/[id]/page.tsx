import type { ReactNode } from "react";
import { getCurrentUser } from "@/app/_auth/session";
import Link from "next/link";
import { cn } from "cn";
import { LocalDate } from "@/components/local-date";
import type { Metadata } from "next";
import { tmdbImageUrl } from "@/infra/catalog/tmdb/images";
import { SectionHeader } from "@/components/section-header";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache, Suspense } from "react";
import { getTitleCached } from "@/app/_catalog/cached-title";
import { listTitleEpisodes as listTitleEpisodesUncached } from "@/app/_catalog/gateway";
import { SeasonWatchSlot } from "@/app/_library/season-watch-slot";
import { getLibraryState } from "@/app/_library/state";
import { StatusSlot } from "@/app/_library/status-slot";
import { WatchSlot } from "@/app/_library/watch-slot";
import {
  CommentsTabSlot,
  FocusedCommentSlot,
  SeasonCommentsSlot,
} from "@/app/_comments/comments-slots";
import { getCommentOverview } from "@/app/_comments/state";
import { RatingSlot } from "@/app/_ratings/rating-slot";
import { getRatingSummary } from "@/app/_ratings/state";
import { BackLink } from "@/components/back-link";
import {
  CommentsTargetProvider,
  TITLE_TABS_ID,
} from "@/components/comments/comments-target-context";
import { Icon } from "@/components/icon";
import { TitleHero } from "@/components/catalog/title-hero";
import { ExpandableText } from "@/components/expandable-text";
import { TitleMenuSlot } from "@/app/_title/title-menu-slot";
import { MovieReactionsSlot } from "@/app/_title/movie-reactions-slot";
import { SeasonAccordionItem } from "@/components/catalog/season-accordion-item";
import { TitleFriends } from "@/components/catalog/title-friends";
import { TitleCast } from "@/components/catalog/title-cast";
import { WatchProviders } from "@/components/catalog/watch-providers";
import { LoadingRegion } from "@/components/loading/loading-region";
import {
  EpisodeListSkeleton,
  EpisodesSkeleton,
  TitleSkeleton,
} from "@/components/loading/title-skeleton";
import { RatingAverage } from "@/components/rating-average";
import { Badge } from "@/components/ui/badge";
import { CompactTitleBar } from "@/components/catalog/compact-title-bar";
import {
  TitleTabElsewhere,
  TitleTabPanel,
  TitleTabsControl,
  TitleTabsProvider,
} from "@/components/catalog/title-tabs";
import { HeroRatings } from "@/app/_title/hero-ratings";
import { NextEpisodeSlot } from "@/app/_title/next-episode-slot";
import { TmdbRating } from "@/components/tmdb-rating";
import { CATALOG_COUNTRY, type CatalogTitle } from "@/domain/catalog/types";
import { watchedInRound } from "@/domain/library/rounds";
import { computeSeasonProgress } from "@/domain/library/season-progress";
import { todayIn } from "@/domain/library/watch-date";
import { sharePreview } from "@/lib/share-preview";

// Metadados e página leem o mesmo título: uma consulta por requisição (e, com
// o cache do Next, nem isso: o título fica em memória por algumas horas).
const getTitle = cache(getTitleCached);
// O botão da temporada e a lista de episódios leem os mesmos episódios.
// Uma leitura por título (não por temporada): séries longas têm dezenas de
// temporadas e cada leitura separada ocupava uma conexão do banco.
const listTitleEpisodes = cache(listTitleEpisodesUncached);

export async function generateMetadata({
  params,
}: PageProps<"/titulo/[id]">): Promise<Metadata> {
  const { id } = await params;
  const t = await getTranslations("Title");
  const result = await getTitle(id);
  if (!result.ok)
    return { title: `${t("notFound")} · Flomo`, robots: { index: false } };
  const description = result.value.overview ?? t("metaDescription");
  const poster = tmdbImageUrl(result.value.posterPath, "w780");
  return {
    title: `${result.value.title} · Flomo`,
    description,
    // Preview ao compartilhar: o pôster do próprio título, nunca o de outro.
    ...sharePreview({
      title: `${result.value.title} · Flomo`,
      description,
      image: poster ? { url: poster, alt: result.value.title } : undefined,
    }),
  };
}

export default function TitlePage({
  params,
  searchParams,
}: PageProps<"/titulo/[id]">) {
  return (
    <>
      <Suspense
        fallback={
          <LoadingRegion>
            <TitleSkeleton />
          </LoadingRegion>
        }
      >
        <TitleContent params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function TitleContent({
  params,
  searchParams,
}: Pick<PageProps<"/titulo/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const result = await getTitle(id);
  if (!result.ok) notFound();
  const title = result.value;
  const t = await getTranslations();

  const year = title.releaseDate?.slice(0, 4);
  const runtime = title.runtime
    ? t(title.mediaType === "tv" ? "Title.episodeRuntime" : "Title.runtime", {
        minutes: title.runtime,
      })
    : null;
  const facts = [
    t(`MediaType.${title.mediaType}`),
    year,
    t(`Status.${title.status}`),
    runtime,
  ].filter(Boolean);

  const isMovie = title.mediaType === "movie";
  // Filme e série já aparecem nos fatos; o selo é só para as outras.
  const category =
    title.category && title.category !== "movie" && title.category !== "series"
      ? t(`Category.${title.category}`)
      : undefined;
  const login = loginHref(`/titulo/${title.id}`);

  const menu = (className?: string) => (
    <Suspense fallback={<span className="size-12 shrink-0" />}>
      <TitleMenuSlot
        titleId={title.id}
        title={title.title}
        isMovie={isMovie}
        triggerClassName={className}
      />
    </Suspense>
  );
  const bookmark = (
    <Suspense fallback={null}>
      <StatusSlot titleId={title.id} prominence="secondary" />
    </Suspense>
  );
  const libraryButton = (
    <div className="min-w-0 flex-1">
      <Suspense fallback={null}>
        <StatusSlot titleId={title.id} prominence="primary" />
      </Suspense>
    </div>
  );
  const originalTitle =
    title.originalTitle !== title.title
      ? t("Title.originalTitle", { title: title.originalTitle })
      : null;
  const genres = title.genres.filter((genre) => genre !== category);

  // Celular: uma coluna na ordem de `order-*`. Desktop (#928): duas colunas,
  // principal e lateral de 22rem. Os dois contêineres são `contents` no
  // celular, então os blocos entram na mesma coluna. Na série, as abas
  // (#1217) decidem o que aparece.
  const article = (
    <article className="flex flex-col gap-5 two-col:grid two-col:grid-cols-[minmax(0,1fr)_22rem] two-col:items-start two-col:gap-8">
      <div className="order-1 two-col:order-none two-col:col-span-2">
        <TitleHero
          title={title.title}
          facts={facts.join(" · ")}
          posterPath={title.posterPath}
          posterAlt={t("Title.poster", { title: title.title })}
          backdropPath={title.backdropPath}
          topLeft={<BackLink fallbackHref="/descobrir" />}
          ratings={
            <Suspense fallback={null}>
              <HeroRatings titleId={title.id} tmdb={title.tmdbRating ?? null} />
            </Suspense>
          }
        >
          <CompactTitleBar
            title={title.title}
            back={<BackLink fallbackHref="/descobrir" />}
            menu={menu()}
          />
        </TitleHero>
      </div>

      <div className="contents two-col:flex two-col:min-w-0 two-col:flex-col two-col:gap-6">
        <div
          id={TITLE_TABS_ID}
          className={cn(
            "flex scroll-mt-20 items-center gap-2 two-col:order-none two-col:max-w-96",
            isMovie ? "order-4" : "order-3",
          )}
        >
          <div className="min-w-0 flex-1">
            <TitleTabsControl
              ariaLabel={t("Title.tabs")}
              labels={{
                episodios: isMovie ? undefined : t("Title.tabEpisodes"),
                sobre: t("Title.tabAbout"),
                comentarios: t("Title.tabComments"),
              }}
            />
          </div>
          {/* Na série, o visitante não tem botão de biblioteca: o menu fica
              junto das abas em vez de sozinho numa linha. */}
          {isMovie ? null : (
            <Suspense fallback={null}>
              <ForViewer signedIn={false}>
                {menu("shrink-0 bg-field-fill")}
              </ForViewer>
            </Suspense>
          )}
        </div>

        {isMovie ? (
          <TitleTabPanel
            tab="sobre"
            className="order-6 flex min-w-0 flex-col gap-4 empty:hidden two-col:order-none"
          >
            {/* Só depois de marcar como visto (#559). */}
            <Suspense fallback={null}>
              <MovieReactionsSlot titleId={title.id} />
            </Suspense>
          </TitleTabPanel>
        ) : null}

        <TitleTabPanel tab="sobre" className="order-6 two-col:order-none">
          <section className="flex flex-col gap-2" aria-labelledby="sinopse">
            <SectionHeader id="sinopse" title={t("Title.overview")} />
            {title.overview ? (
              <ExpandableText
                text={title.overview}
                moreLabel={t("Title.seeMore")}
                lessLabel={t("Title.seeLess")}
              />
            ) : (
              <p className="text-muted-foreground">{t("Title.noOverview")}</p>
            )}
            {originalTitle ? (
              <p className="text-sm break-words text-muted-foreground">
                {originalTitle}
              </p>
            ) : null}
            {category || genres.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {category ? (
                  <li>
                    <Badge>{category}</Badge>
                  </li>
                ) : null}
                {genres.map((genre) => (
                  <li key={genre} className="max-w-full">
                    <Badge variant="secondary" className="max-w-full truncate">
                      {genre}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </TitleTabPanel>

        {!isMovie && title.seasons.length > 0 ? (
          <TitleTabPanel tab="episodios" className="order-6 two-col:order-none">
            <Suspense
              fallback={
                <LoadingRegion>
                  <EpisodesSkeleton />
                </LoadingRegion>
              }
            >
              <Seasons title={title} searchParams={searchParams} />
            </Suspense>
          </TitleTabPanel>
        ) : null}

        <TitleTabPanel tab="comentarios" className="order-6 two-col:order-none">
          <Suspense fallback={null}>
            {isMovie ? (
              <CommentsTabSlot
                titleId={title.id}
                isMovie
                seasons={[]}
                loginHref={login}
              />
            ) : (
              <SeriesComments title={title} loginHref={login} />
            )}
          </Suspense>
        </TitleTabPanel>

        <TitleTabPanel
          tab="sobre"
          className="order-9 empty:hidden two-col:order-none"
        >
          <Suspense fallback={null}>
            <TitleCast titleId={title.id} />
          </Suspense>
        </TitleTabPanel>
      </div>

      <aside className="contents two-col:flex two-col:min-w-0 two-col:flex-col two-col:gap-5">
        <div className="order-2 flex items-start gap-2 has-[>:only-child:empty]:hidden two-col:order-none">
          {isMovie ? (
            <>
              <div className="min-w-0 flex-1">
                <Suspense fallback={null}>
                  <WatchSlot
                    layout="page"
                    kind="movie"
                    titleId={title.id}
                    hasAirDate={Boolean(title.releaseDate)}
                    loginHref={login}
                    releaseDate={title.releaseDate}
                  />
                </Suspense>
              </div>
              {bookmark}
            </>
          ) : (
            <Suspense fallback={libraryButton}>
              <NextEpisodeSlot
                titleId={title.id}
                fallback={libraryButton}
                bookmark={bookmark}
              />
            </Suspense>
          )}
          {isMovie ? (
            menu("size-12! shrink-0 bg-field-fill [&_svg]:size-5!")
          ) : (
            <Suspense fallback={null}>
              <ForViewer signedIn>
                {menu("size-12! shrink-0 bg-field-fill [&_svg]:size-5!")}
              </ForViewer>
            </Suspense>
          )}
        </div>
        {isMovie ? (
          <TitleTabPanel
            tab="sobre"
            desktopAlways
            className="order-5 empty:hidden two-col:order-none"
          >
            <Suspense fallback={null}>
              <RatingSlot titleId={title.id} showLabel layout="page" />
            </Suspense>
          </TitleTabPanel>
        ) : null}
        {/* No celular as notas vão no cabeçalho; na série, também na aba
            Sobre. Na coluna lateral do desktop ficam em todas as abas, para
            "Onde assistir" não mudar de lugar na troca. */}
        <TitleTabPanel
          tab="sobre"
          desktopAlways
          // No filme este bloco só existe no desktop: vazio no celular, ele
          // dobrava o espaço entre "Sua nota" e as reações.
          className={cn(
            "order-5 two-col:order-none",
            isMovie && "hidden two-col:block",
          )}
        >
          <div
            className={
              isMovie
                ? "hidden gap-3 two-col:grid"
                : "grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-3 empty:hidden"
            }
          >
            <Suspense fallback={null}>
              <TitleAverage titleId={title.id} />
            </Suspense>
            {!isMovie && title.tmdbRating ? (
              <TmdbRating rating={title.tmdbRating} />
            ) : null}
          </div>
        </TitleTabPanel>
        <TitleTabPanel
          tab="sobre"
          desktopAlways
          className="order-8 empty:hidden two-col:order-none"
        >
          <Suspense fallback={null}>
            <WatchProviders titleId={title.id} />
          </Suspense>
        </TitleTabPanel>
        <TitleTabElsewhere tab="sobre">
          <section className="flex flex-col gap-2" aria-labelledby="resumo">
            <SectionHeader id="resumo" title={t("Title.overview")} />
            <p className="text-sm break-words text-muted-foreground">
              {title.overview ?? t("Title.noOverview")}
            </p>
          </section>
        </TitleTabElsewhere>
        <TitleTabPanel
          tab="sobre"
          desktopAlways
          className="order-10 empty:hidden two-col:order-none"
        >
          <Suspense fallback={null}>
            <TitleFriends titleId={title.id} />
          </Suspense>
        </TitleTabPanel>
      </aside>
    </article>
  );

  return (
    <TitleTabsProvider initial={isMovie ? "sobre" : "episodios"}>
      <CommentsTargetProvider>
        {article}
        <Suspense fallback={null}>
          <FocusedCommentSlot titleId={title.id} searchParams={searchParams} />
        </Suspense>
      </CommentsTargetProvider>
    </TitleTabsProvider>
  );
}

// Média das notas de todos os usuários: do filme ou, na série, de todos os
// episódios, em cartão. Sem nota nenhuma, o cartão diz "Sem notas ainda".
async function TitleAverage({ titleId }: { titleId: string }) {
  const summary = await getRatingSummary(titleId);
  return <RatingAverage average={summary?.overall ?? null} card />;
}

async function SeasonAverage({
  titleId,
  seasonNumber,
}: {
  titleId: string;
  seasonNumber: number;
}) {
  const summary = await getRatingSummary(titleId);
  const average = summary?.bySeason[seasonNumber];
  return average ? <RatingAverage average={average} /> : null;
}

async function EpisodeAverage({
  titleId,
  episodeId,
}: {
  titleId: string;
  episodeId: string;
}) {
  const summary = await getRatingSummary(titleId);
  const average = summary?.byEpisode[episodeId];
  return average ? <RatingAverage average={average} compact /> : null;
}

// Atalho para os comentários, que ficam na página do episódio. Aparece em todo
// episódio já lançado, mesmo sem comentários.
async function EpisodeCommentCount({
  titleId,
  episodeId,
  episodeNumber,
  airDate,
}: {
  titleId: string;
  episodeId: string;
  episodeNumber: number;
  airDate: string | null;
}) {
  const view = await getCommentOverview(titleId);
  if (view.kind !== "ok") return null;
  const count = view.counts.find((c) => c.episodeId === episodeId)?.count ?? 0;
  const released =
    airDate !== null && airDate <= todayIn(CATALOG_COUNTRY, new Date());
  if (count === 0 && !released) return null;
  const t = await getTranslations("Comments");
  return (
    <Link
      href={`/episodio/${episodeId}#comentarios`}
      prefetch={false}
      aria-label={t("episodeLink", { count, number: episodeNumber })}
      className="relative z-10 inline-flex items-center gap-1 rounded-field text-xs text-muted-foreground tabular-nums outline-none before:absolute before:-inset-x-2 before:-inset-y-3.5 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Icon name="chatbubble" className="size-3.5" />
      {count}
    </Link>
  );
}

function loginHref(next: string) {
  return `/entrar?next=${encodeURIComponent(next)}`;
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

// Situação de cada temporada para a aba Comentários: com episódio lançado por ver, os
// comentários dela pedem confirmação (spoiler).
async function SeriesComments({
  title,
  loginHref,
}: {
  title: CatalogTitle;
  loginHref: string;
}) {
  const [byTitle, view] = await Promise.all([
    listTitleEpisodes(title.id),
    getLibraryState(title.id),
  ]);
  const watched = new Set(
    view.kind === "ok"
      ? view.state.watched.flatMap((w) => (w.episodeId ? [w.episodeId] : []))
      : [],
  );
  const today = todayIn(CATALOG_COUNTRY, new Date());
  const seasons = title.seasons.map((season) => {
    const episodes = byTitle.ok
      ? (byTitle.value[season.seasonNumber] ?? [])
      : [];
    const [progress] = computeSeasonProgress(
      [{ seasonNumber: season.seasonNumber, episodes }],
      watched,
      today,
    );
    return {
      seasonId: season.id,
      seasonNumber: season.seasonNumber,
      unfinished: progress.watched === 0 || progress.missing > 0,
    };
  });
  return (
    <CommentsTabSlot
      titleId={title.id}
      isMovie={false}
      seasons={seasons}
      loginHref={loginHref}
    />
  );
}

// Mostra o conteúdo só para quem entrou, ou só para visitante.
async function ForViewer({
  signedIn,
  children,
}: {
  signedIn: boolean;
  children: ReactNode;
}) {
  const user = await getCurrentUser();
  return Boolean(user) === signedIn ? children : null;
}

async function Seasons({
  title,
  searchParams,
}: {
  title: CatalogTitle;
  searchParams: PageProps<"/titulo/[id]">["searchParams"];
}) {
  // `searchParams` só é lido aqui: o cabeçalho e a sinopse não dependem da
  // requisição e saem sem esperar por ele.
  const selected = firstValue((await searchParams).temporada);
  const t = await getTranslations("Title");
  const tl = await getTranslations("Library");
  const label = (n: number) =>
    n === 0 ? t("specials") : t("season", { number: n });
  const regular = title.seasons.filter((s) => s.seasonNumber > 0);

  // Progresso de cada temporada regular para o cabeçalho (e para decidir qual
  // abre sozinha). Vem do que o usuário já viu; visitante não tem progresso.
  const [byTitle, view] = await Promise.all([
    listTitleEpisodes(title.id),
    getLibraryState(title.id),
  ]);
  const today = todayIn(CATALOG_COUNTRY, new Date());
  const seasonEpisodes = regular.map((s) => ({
    seasonNumber: s.seasonNumber,
    episodes: (byTitle.ok ? (byTitle.value[s.seasonNumber] ?? []) : []).map(
      (e) => ({
        id: e.id,
        airDate: e.airDate,
      }),
    ),
  }));
  // Numa rodada (#91) os checks e o andamento são os dela.
  const seen = view.kind === "ok" ? watchedInRound(view.state) : null;
  const watchedIds = seen
    ? new Set(seen.flatMap((w) => (w.episodeId ? [w.episodeId] : [])))
    : null;
  const rewatchedIds = new Set(
    seen
      ? seen.flatMap((w) =>
          w.episodeId && w.records.length > 1 ? [w.episodeId] : [],
        )
      : [],
  );
  const progress = watchedIds
    ? computeSeasonProgress(seasonEpisodes, watchedIds, today, rewatchedIds)
    : null;
  const progressOf = (n: number) =>
    progress?.find((p) => p.seasonNumber === n) ?? null;

  // Aberta: a da URL (`fechadas` = nenhuma); sem ela, a primeira com
  // episódios pendentes; tudo visto, a primeira.
  const openNumber =
    selected === "fechadas"
      ? null
      : (title.seasons.find((s) => String(s.seasonNumber) === selected)
          ?.seasonNumber ??
        progress?.find((p) => p.missing > 0)?.seasonNumber ??
        regular[0]?.seasonNumber ??
        title.seasons[0]?.seasonNumber ??
        null);

  return (
    <section className="flex flex-col gap-4" aria-labelledby="temporadas">
      {/* A aba já nomeia a seção na tela. */}
      <h2 id="temporadas" className="sr-only">
        {t("seasons")} ({regular.length})
      </h2>
      <div
        role="group"
        className="flex flex-col gap-2"
        aria-label={t("seasonsNav")}
      >
        {/* Especiais (temporada 0) depois das temporadas regulares. */}
        {title.seasons
          .toSorted(
            (a, b) =>
              Number(a.seasonNumber === 0) - Number(b.seasonNumber === 0),
          )
          .map((season) => {
            const n = season.seasonNumber;
            const open = n === openNumber;
            const p = progressOf(n);
            const total = season.episodeCount;
            const hasAirDate = seasonEpisodes.some(
              (s) => s.seasonNumber <= n && s.episodes.some((e) => e.airDate),
            );
            return (
              <SeasonAccordionItem
                key={season.id}
                id={`temporada-${n}`}
                title={label(n)}
                open={open}
                toggleHref={`/titulo/${title.id}?temporada=${open ? "fechadas" : n}`}
                progress={
                  p
                    ? {
                        watched: p.watched,
                        total: p.total,
                        label: [
                          tl("seasonProgress", {
                            watched: p.watched,
                            total: p.total,
                          }),
                          p.rewatched > 0
                            ? tl("seasonRewatched", { count: p.rewatched })
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · "),
                      }
                    : null
                }
                summary={p ? undefined : t("episodeCount", { count: total })}
                average={
                  <Suspense fallback={null}>
                    <SeasonAverage titleId={title.id} seasonNumber={n} />
                  </Suspense>
                }
                extra={
                  <Suspense fallback={null}>
                    <SeasonCommentsSlot
                      titleId={title.id}
                      seasonId={season.id}
                      targetName={label(n)}
                    />
                  </Suspense>
                }
                actions={
                  n > 0 ? (
                    <Suspense fallback={null}>
                      <SeasonWatchSlot
                        titleId={title.id}
                        seasonNumber={n}
                        progress={p}
                        anonymous={view.kind === "anonymous"}
                        hasAirDate={hasAirDate}
                        today={today}
                        loginHref={loginHref(
                          `/titulo/${title.id}?temporada=${n}`,
                        )}
                      />
                    </Suspense>
                  ) : null
                }
              >
                <Suspense
                  fallback={
                    <LoadingRegion>
                      <EpisodeListSkeleton />
                    </LoadingRegion>
                  }
                >
                  <Episodes titleId={title.id} seasonNumber={n} />
                </Suspense>
              </SeasonAccordionItem>
            );
          })}
      </div>
    </section>
  );
}

async function Episodes({
  titleId,
  seasonNumber,
}: {
  titleId: string;
  seasonNumber: number;
}) {
  const t = await getTranslations("Title");
  const result = await listTitleEpisodes(titleId);
  const list = result.ok ? (result.value[seasonNumber] ?? []) : [];
  if (list.length === 0) {
    return <p className="text-muted-foreground">{t("noEpisodes")}</p>;
  }
  return (
    <ol className="flex flex-col divide-y divide-border">
      {list.map((episode) => (
        <li
          key={episode.id}
          className="relative isolate grid grid-cols-[auto_minmax(0,1fr)_auto] content-center items-center gap-x-3 py-3 first:pt-1 last:pb-1"
        >
          <div className="col-span-2 col-start-1 row-start-1 flex min-w-0 flex-col gap-0.5">
            <p className="break-words">
              {episode.episodeNumber}.{" "}
              {/* A linha toda abre o episódio: o link se estica por cima dela
                  e os controles ficam acima (`z-10`). O nome do link é só o
                  nome do episódio. */}
              <Link
                href={`/episodio/${episode.id}`}
                prefetch={false}
                className="before:absolute before:inset-0 hover:text-accent-text"
              >
                {episode.name ??
                  t("unnamedEpisode", { number: episode.episodeNumber })}
              </Link>
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="text-xs text-muted-foreground">
                {episode.airDate ? <LocalDate value={episode.airDate} /> : null}
                {episode.airDate && episode.runtime ? " · " : null}
                {episode.runtime ? `${episode.runtime} min` : null}
              </p>
              <Suspense fallback={null}>
                <EpisodeAverage titleId={titleId} episodeId={episode.id} />
              </Suspense>
              <Suspense fallback={null}>
                <EpisodeCommentCount
                  titleId={titleId}
                  episodeId={episode.id}
                  episodeNumber={episode.episodeNumber}
                  airDate={episode.airDate}
                />
              </Suspense>
            </div>
          </div>
          {/* `contents`: check, nota e data são células da grade da linha. */}
          <div className="contents *:z-10">
            <Suspense fallback={null}>
              <WatchSlot
                kind="episode"
                titleId={titleId}
                episodeId={episode.id}
                releaseDate={episode.airDate}
                position={{
                  seasonNumber,
                  episodeNumber: episode.episodeNumber,
                }}
                hasAirDate={Boolean(episode.airDate)}
                loginHref={loginHref(
                  `/titulo/${titleId}?temporada=${seasonNumber}`,
                )}
              />
              <RatingSlot titleId={titleId} episodeId={episode.id} />
            </Suspense>
          </div>
        </li>
      ))}
    </ol>
  );
}
