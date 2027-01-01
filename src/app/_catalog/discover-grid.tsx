import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { discoverCatalog } from "@/app/_catalog/gateway";
import { getPosterActions } from "@/app/_catalog/poster-actions";
import { DiscoverCountReporter } from "@/components/catalog/discover-result-count";
import { PosterCard } from "@/components/catalog/poster-card";
import { POSTER_GRID_CLASS } from "@/components/catalog/poster-grid";
import { EmptyState } from "@/components/empty-state";
import { PaginationNav } from "@/components/pagination-nav";
import { Button } from "@/components/ui/button";
import {
  DISCOVER_GENRES,
  DISCOVER_MAX_PAGE,
  SHELF_PROVIDERS,
} from "@/contracts/catalog";
import {
  discoverHref,
  discoverInputOf,
  type DiscoverState,
} from "@/lib/discover-url";
import { titleRefPath } from "@/lib/title-paths";
import { ratingRangeShort } from "@/lib/rating-range";
import { textLinkVariants } from "@/components/text-link";

// Grade de resultados do Descobrir com filtros: no lugar das prateleiras
// quando há algum filtro. Lê o catálogo (com cache no banco) pelo caso de uso
// `discoverCatalog`; erro vira aviso, sem derrubar a tela.
export async function DiscoverGrid({ state }: { state: DiscoverState }) {
  const t = await getTranslations("Discover");
  const tTitle = await getTranslations("Title");
  const result = await discoverCatalog(discoverInputOf(state));

  if (!result.ok) {
    return (
      <p role="alert" className="text-destructive">
        {result.error.message}
      </p>
    );
  }

  const { items, totalPages, totalResults, page } = result.value;

  if (items.length === 0) {
    // Página além do fim (link antigo): não diz que nada combina.
    if (state.page > 1) {
      return (
        <div className="flex flex-col items-start gap-3">
          <p className="text-muted-foreground">{t("grid.emptyPage")}</p>
          <Button
            variant="outline"
            render={<Link href={discoverHref({ ...state, page: 1 })} />}
            nativeButton={false}
          >
            {t("grid.backToFirst")}
          </Button>
        </div>
      );
    }
    // Diz quais filtros ficaram sem resultado e, com um tipo escolhido
    // (Séries, Filmes, Novelas, Animes), oferece o mesmo filtro em Tudo.
    const active = [
      state.media !== "tudo" ? t(`media.${state.media}`) : null,
      ...state.genres.map(
        (id) => DISCOVER_GENRES.find((g) => g.id === id)?.label ?? id,
      ),
      state.providerId
        ? (SHELF_PROVIDERS.find((p) => p.id === state.providerId)?.name ?? null)
        : null,
      state.yearBand
        ? t(`filters.yearBands.${state.yearBand}`)
        : state.year
          ? String(state.year)
          : null,
      state.minRating || state.maxRating
        ? `★ ${ratingRangeShort(state.minRating, state.maxRating)}`
        : null,
    ].filter((label): label is string => label !== null);
    return (
      <EmptyState
        title={t("grid.emptyTitle")}
        description={
          active.length > 0
            ? t(
                state.media === "tudo"
                  ? "grid.emptyDescriptionAllTypes"
                  : "grid.emptyDescription",
                { filters: active.join(" · ") },
              )
            : t("grid.emptyDescriptionNone")
        }
        action={
          <div className="flex flex-wrap justify-center gap-2">
            {state.media !== "tudo" ? (
              <Button
                variant="outline"
                render={
                  <Link
                    href={discoverHref({ ...state, media: "tudo", page: 1 })}
                  />
                }
                nativeButton={false}
              >
                {t("grid.tryAllTypes")}
              </Button>
            ) : null}
            <Button
              variant="outline"
              render={<Link href="/descobrir" />}
              nativeButton={false}
            >
              {t("filters.clearAll")}
            </Button>
          </div>
        }
      />
    );
  }

  const actions = await getPosterActions(items);
  const lastPage = Math.min(totalPages, DISCOVER_MAX_PAGE);
  const notes = [
    state.genres.length === 2 ? t("grid.noteBothGenres") : null,
  ].filter((note): note is string => note !== null);

  return (
    <section aria-label={t("grid.label")} className="flex flex-col gap-4">
      <DiscoverCountReporter count={totalResults} />
      <ul className={POSTER_GRID_CLASS}>
        {items.map((item, index) => (
          <li key={`${item.ref.mediaType}-${item.ref.externalId}`}>
            <PosterCard
              href={titleRefPath(item.ref)}
              posterPath={item.posterPath}
              posterAlt={tTitle("poster", { title: item.title })}
              title={item.title}
              year={item.releaseDate?.slice(0, 4)}
              action={actions[index]}
            />
          </li>
        ))}
      </ul>
      <PaginationNav
        page={page}
        lastPage={lastPage}
        hrefOf={(target) => discoverHref({ ...state, page: target })}
        labels={{
          aria: t("grid.pagination"),
          previous: t("grid.previous"),
          next: t("grid.next"),
          goTo: (n) => t("grid.goToPage", { page: n }),
        }}
      />
      {notes.map((note) => (
        <p key={note} className="text-xs text-muted-foreground">
          {note}
        </p>
      ))}
      {state.providerId ? (
        <p className="text-xs text-muted-foreground">
          {t("providerNote")}{" "}
          <a
            href="https://www.justwatch.com/"
            target="_blank"
            rel="noopener noreferrer"
            className={textLinkVariants()}
          >
            JustWatch
          </a>
        </p>
      ) : null}
    </section>
  );
}
