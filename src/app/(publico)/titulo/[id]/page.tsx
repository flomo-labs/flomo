import Link from "next/link";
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
  CommentsPanelSlot,
  CommentsPreviewSlot,
  FocusedCommentSlot,
  SeasonCommentsSlot,
} from "@/app/_comments/comments-slots";
import { getCommentOverview } from "@/app/_comments/state";
import { RatingSlot } from "@/app/_ratings/rating-slot";
import { getRatingSummary } from "@/app/_ratings/state";
import { BackLink } from "@/components/back-link";
import { CommentsPanelProvider } from "@/components/comments/comments-panel-context";
import { Icon } from "@/components/icon";
import { TitleHero } from "@/components/catalog/title-hero";
import { ExpandableText } from "@/components/expandable-text";
import { TitleMenuSlot } from "@/app/_title/title-menu-slot";
import { MovieReactionsSlot } from "@/app/_title/movie-reactions-slot";
import { ScrollToTopButton } from "@/components/scroll-to-top-button";
import { RoundPicker } from "@/components/catalog/round-picker";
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
import { TmdbRating } from "@/components/tmdb-rating";
import { CATALOG_COUNTRY, type CatalogTitle } from "@/domain/catalog/types";
import { currentRound, watchedInRound } from "@/domain/library/rounds";
import { computeSeasonProgress } from "@/domain/library/season-progress";
import { todayIn } from "@/domain/library/watch-date";
import { sharePreview } from "@/lib/share-preview";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
  const login = loginHref(`/titulo/${title.id}`);

  // Celular: uma coluna na ordem de `order-*`. Desktop (#928): duas colunas
  // como na tela do episódio, principal e lateral de 22rem. Os dois
  // contêineres são `contents` no celular, então os blocos entram na mesma
  // coluna e a ordem vem das classes `order-*`.
  return (
    <CommentsPanelProvider>
      <article className="flex flex-col gap-5 two-col:grid two-col:grid-cols-[minmax(0,1fr)_22rem] two-col:items-start two-col:gap-8">
        {/* Cabeçalho na largura toda, com as ações dentro dele no desktop e logo
          abaixo no celular. Uma ação principal (HIG): série, adicionar à
          biblioteca. Filme, marcar como visto (mesmo fluxo do episódio) e
          "Quero ver" ao lado. */}
        <div className="order-1 two-col:order-none two-col:col-span-2">
          <TitleHero
            title={title.title}
            originalTitleLabel={
              title.originalTitle !== title.title
                ? t("Title.originalTitle", { title: title.originalTitle })
                : undefined
            }
            facts={facts.join(" · ")}
            genres={title.genres}
            posterPath={title.posterPath}
            posterAlt={t("Title.poster", { title: title.title })}
            backdropPath={title.backdropPath}
            topLeft={<BackLink fallbackHref="/descobrir" />}
            topRight={
              <Suspense fallback={null}>
                <TitleMenuSlot
                  titleId={title.id}
                  title={title.title}
                  isMovie={isMovie}
                />
              </Suspense>
            }
            actions={
              isMovie ? (
                <>
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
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
                  <Suspense fallback={null}>
                    <StatusSlot titleId={title.id} prominence="secondary" />
                  </Suspense>
                </>
              ) : (
                <Suspense fallback={null}>
                  <StatusSlot titleId={title.id} prominence="primary" />
                </Suspense>
              )
            }
          />
        </div>

        <div className="contents two-col:flex two-col:min-w-0 two-col:flex-col two-col:gap-8">
          {isMovie ? (
            <div className="order-5 flex min-w-0 flex-col gap-6 empty:hidden two-col:order-none">
              {/* Só depois de marcar como visto (#559). */}
              <Suspense fallback={null}>
                <MovieReactionsSlot titleId={title.id} />
              </Suspense>
            </div>
          ) : null}

          <section
            className="order-6 flex flex-col gap-2 two-col:order-none"
            aria-labelledby="sinopse"
          >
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
          </section>

          {!isMovie && title.seasons.length > 0 ? (
            <div className="order-8 two-col:order-none">
              <Suspense
                fallback={
                  <LoadingRegion>
                    <EpisodesSkeleton />
                  </LoadingRegion>
                }
              >
                <Seasons title={title} searchParams={searchParams} />
              </Suspense>
            </div>
          ) : null}

          <div className="order-9 empty:hidden two-col:order-none">
            <Suspense fallback={null}>
              <TitleCast titleId={title.id} />
            </Suspense>
          </div>
        </div>

        <aside className="contents two-col:flex two-col:min-w-0 two-col:flex-col two-col:gap-8">
          {/* Médias lado a lado: escalas e públicos diferentes não se misturam. */}
          <div className="order-3 grid grid-cols-2 gap-3 empty:hidden two-col:order-none">
            <Suspense fallback={null}>
              <TitleAverage titleId={title.id} />
            </Suspense>
            {title.tmdbRating ? <TmdbRating rating={title.tmdbRating} /> : null}
          </div>
          {isMovie ? (
            <div className="order-4 empty:hidden two-col:order-none">
              <Suspense fallback={null}>
                <RatingSlot titleId={title.id} showLabel layout="page" />
              </Suspense>
            </div>
          ) : null}
          <div className="order-5 empty:hidden two-col:order-none">
            <Suspense fallback={null}>
              <CommentsPreviewSlot titleId={title.id} loginHref={login} />
            </Suspense>
          </div>
          <div className="order-7 empty:hidden two-col:order-none">
            <Suspense fallback={null}>
              <TitleFriends titleId={title.id} />
            </Suspense>
          </div>
          <div className="order-10 empty:hidden two-col:order-none">
            <Suspense fallback={null}>
              <WatchProviders titleId={title.id} />
            </Suspense>
          </div>
        </aside>
      </article>
      <Suspense fallback={null}>
        <FocusedCommentSlot titleId={title.id} searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={null}>
        {isMovie ? (
          <CommentsPanelSlot titleId={title.id} isMovie seasons={[]} />
        ) : (
          <SeriesCommentsPanel title={title} />
        )}
      </Suspense>
    </CommentsPanelProvider>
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
      className={cn(
        buttonVariants({ variant: "outline" }),
        "gap-1.5 px-3 tabular-nums",
      )}
    >
      <Icon name="chatbubble" />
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

// Situação de cada temporada para o painel: com episódio lançado por ver, os
// comentários dela pedem confirmação (spoiler).
async function SeriesCommentsPanel({ title }: { title: CatalogTitle }) {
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
    <CommentsPanelSlot titleId={title.id} isMovie={false} seasons={seasons} />
  );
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
  const query = await searchParams;
  const selected = firstValue(query.temporada);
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
  // Rodadas (#91): a tela mostra a atual; `?rodada=` consulta uma anterior.
  const current = view.kind === "ok" ? currentRound(view.state) : 1;
  const asked = Number(firstValue(query.rodada));
  const round =
    Number.isInteger(asked) && asked >= 1 && asked < current ? asked : current;
  const past = round < current;
  const seen = view.kind === "ok" ? watchedInRound(view.state, round) : null;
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
      <SectionHeader
        id="temporadas"
        title={
          <>
            {t("seasons")}{" "}
            <span className="font-normal text-muted-foreground">
              ({regular.length})
            </span>
          </>
        }
      />
      {current > 1 ? (
        <RoundPicker
          titleId={title.id}
          selected={round}
          ariaLabel={t("roundsNav")}
          options={Array.from({ length: current }, (_, i) => ({
            number: i + 1,
            label: t("round", { number: i + 1 }),
          }))}
        />
      ) : null}
      <div
        role="group"
        className="flex flex-col gap-2"
        aria-label={t("seasonsNav")}
      >
        {title.seasons.map((season) => {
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
              toggleHref={`/titulo/${title.id}?temporada=${open ? "fechadas" : n}${past ? `&rodada=${round}` : ""}`}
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
                n > 0 && !past ? (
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
              <Suspense fallback={null}>
                <SeasonAverage titleId={title.id} seasonNumber={n} />
              </Suspense>
              <Suspense
                fallback={
                  <LoadingRegion>
                    <EpisodeListSkeleton />
                  </LoadingRegion>
                }
              >
                <Episodes
                  titleId={title.id}
                  seasonNumber={n}
                  round={past ? round : undefined}
                />
              </Suspense>
            </SeasonAccordionItem>
          );
        })}
      </div>
      <ScrollToTopButton label={t("backToTop")} />
    </section>
  );
}

async function Episodes({
  titleId,
  seasonNumber,
  round,
}: {
  titleId: string;
  seasonNumber: number;
  // Rodada anterior em consulta (#91).
  round?: number;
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
          className="flex flex-wrap items-center gap-x-2 gap-y-3 py-4 first:pt-1 last:pb-1"
        >
          <div className="flex w-[calc(100%-3.25rem)] min-w-0 flex-col gap-2">
            <p className="font-medium break-words">
              <span className="text-muted-foreground">
                {episode.episodeNumber}.
              </span>{" "}
              <Link
                href={`/episodio/${episode.id}`}
                prefetch={false}
                className="hover:text-accent-text hover:underline"
              >
                {episode.name ??
                  t("unnamedEpisode", { number: episode.episodeNumber })}
              </Link>
            </p>
            {episode.overview ? (
              <p className="line-clamp-3 text-sm text-muted-foreground break-words">
                {episode.overview}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="text-xs text-muted-foreground">
                {episode.airDate ? <LocalDate value={episode.airDate} /> : null}
                {episode.airDate && episode.runtime ? " · " : null}
                {episode.runtime ? `${episode.runtime} min` : null}
              </p>
              <Suspense fallback={null}>
                <EpisodeAverage titleId={titleId} episodeId={episode.id} />
              </Suspense>
            </div>
          </div>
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
              round={round}
              hasAirDate={Boolean(episode.airDate)}
              loginHref={loginHref(
                `/titulo/${titleId}?temporada=${seasonNumber}`,
              )}
            />
            <RatingSlot titleId={titleId} episodeId={episode.id} />
          </Suspense>
          <Suspense fallback={null}>
            <EpisodeCommentCount
              titleId={titleId}
              episodeId={episode.id}
              episodeNumber={episode.episodeNumber}
              airDate={episode.airDate}
            />
          </Suspense>
        </li>
      ))}
    </ol>
  );
}
