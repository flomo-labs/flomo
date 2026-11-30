import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { discoverCatalog } from "@/app/_catalog/gateway";
import { DiscoverCountReporter } from "@/components/catalog/discover-result-count";
import { PosterCard } from "@/components/catalog/poster-card";
import { EmptyState } from "@/components/empty-state";
import { PaginationNav } from "@/components/pagination-nav";
import { Button } from "@/components/ui/button";
import { DISCOVER_MAX_PAGE } from "@/contracts/catalog";
import {
  discoverHref,
  discoverInputOf,
  GENRES_WITHOUT_SERIES,
  type DiscoverState,
} from "@/lib/discover-url";
import { titleRefPath } from "@/lib/title-paths";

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
    return (
      <EmptyState
        title={t("grid.emptyTitle")}
        description={t("grid.emptyDescription")}
        action={
          <Button
            variant="outline"
            render={<Link href="/descobrir" />}
            nativeButton={false}
          >
            {t("filters.clearAll")}
          </Button>
        }
      />
    );
  }

  const lastPage = Math.min(totalPages, DISCOVER_MAX_PAGE);
  const missingInSeries =
    state.media !== "filmes" &&
    state.genres.some((g) => GENRES_WITHOUT_SERIES.includes(g));
  const notes = [
    state.genres.length === 2 ? t("grid.noteBothGenres") : null,
    missingInSeries ? t("grid.noteSeriesGenres") : null,
  ].filter((note): note is string => note !== null);

  return (
    <section aria-label={t("grid.label")} className="flex flex-col gap-4">
      <DiscoverCountReporter count={totalResults} />
      <p className="text-sm text-muted-foreground">
        {t("grid.count", { count: totalResults })}
      </p>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5">
        {items.map((item) => (
          <li key={`${item.ref.mediaType}-${item.ref.externalId}`}>
            <PosterCard
              href={titleRefPath(item.ref)}
              posterPath={item.posterPath}
              posterAlt={tTitle("poster", { title: item.title })}
              title={item.title}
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
            className="underline underline-offset-4"
          >
            JustWatch
          </a>
        </p>
      ) : null}
    </section>
  );
}
