import { PageHeader } from "@/components/page-header";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/app/_auth/session";
import { PosterTile } from "@/components/catalog/poster-tile";
import { POSTER_GRID_CLASS } from "@/components/catalog/poster-grid";
import { featureEnabled } from "@/app/_early-access/feature";
import { EmptyState } from "@/components/empty-state";
import { ImportInvite } from "@/components/import/import-invite";
import { EmptyTv } from "@/components/illustrations/empty-tv";
import { SectionHeader } from "@/components/section-header";
import { Button } from "@/components/ui/button";
import {
  groupLibrary,
  type LibraryGroup,
} from "@/domain/library/library-groups";
import type { LibraryItem } from "@/domain/library/ports";
import { LibraryCard } from "./library-card";
import { LibraryFilters } from "./library-filters";
import { LibraryRow } from "./library-row";
import { loadLibraryItems } from "./queries";
import {
  LIBRARY_TYPE_PATH,
  LIBRARY_TYPES,
  LIBRARY_VIEWS,
  type LibraryType,
  type LibraryView,
} from "./library-view";

const GRID = POSTER_GRID_CLASS;

export type LibraryMedia = "tv" | "movie";

// Biblioteca inteira com as visões e o recorte por tipo lado a lado. Lê a
// biblioteca e os ocultos uma vez e monta todas as combinações a partir deles,
// para trocar de visão ou de tipo não voltar ao servidor. `initialType` é o
// recorte da rota aberta.
export async function LibraryViews({
  path,
  initialType = "all",
}: {
  path: string;
  initialType?: LibraryType;
}) {
  const t = await getTranslations("LibraryPage");
  const user = await requireUser(path);
  const [all, hidden] = await Promise.all([
    loadLibraryItems(user, "all"),
    loadLibraryItems(user, "hidden"),
  ]);
  if (all === null || hidden === null) {
    return (
      <>
        <PageHeader title={t("title")} />
        <p role="alert" className="text-destructive">
          {t("unavailable")}
        </p>
      </>
    );
  }
  const lists = Object.fromEntries(
    LIBRARY_VIEWS.flatMap((view) =>
      LIBRARY_TYPES.map((type) => {
        const source = view === "hidden" ? hidden : all;
        const mediaType = type === "all" ? undefined : type;
        return [
          `${view}:${type}`,
          <LibraryItems
            key={`${view}:${type}`}
            view={view}
            items={
              mediaType
                ? source.filter((i) => i.mediaType === mediaType)
                : source
            }
            mediaType={mediaType}
          />,
        ];
      }),
    ),
  ) as Record<`${LibraryView}:${LibraryType}`, React.ReactNode>;
  return (
    <LibraryFilters<LibraryView, LibraryType>
      views={LIBRARY_VIEWS}
      types={LIBRARY_TYPES}
      initialType={initialType}
      typePaths={LIBRARY_TYPE_PATH}
      lists={lists}
      labels={{
        title: t("title"),
        filter: t("filter"),
        views: t("views"),
        types: t("types"),
        view: {
          grouped: t("view.grouped"),
          posters: t("view.posters"),
          list: t("view.list"),
          hidden: t("view.hidden"),
        },
        type: { all: t("type.all"), tv: t("series"), movie: t("movies") },
      }}
    />
  );
}

async function LibraryItems({
  view,
  items,
  mediaType,
}: {
  view: LibraryView;
  items: LibraryItem[];
  mediaType?: LibraryMedia;
}) {
  const t = await getTranslations("LibraryPage");
  if (items.length === 0) {
    // Só a Biblioteca toda vazia oferece trazer o histórico de outro serviço.
    const canImport =
      view !== "hidden" && !mediaType && (await featureEnabled("importacao"));
    return (
      <EmptyState
        title={view === "hidden" ? t("emptyHidden") : t("emptyAllTitle")}
        description={view === "hidden" ? undefined : t("emptyAll")}
        icon={view === "hidden" ? undefined : <EmptyTv className="size-28" />}
        action={
          view === "hidden" ? undefined : (
            <Button render={<Link href="/descobrir" />} nativeButton={false}>
              {t("search")}
            </Button>
          )
        }
        secondaryAction={
          view !== "hidden" && canImport ? <ImportInvite /> : undefined
        }
      />
    );
  }
  if (view === "posters") {
    const tt = await getTranslations("Title");
    // Mosaico: só os pôsteres, sem nome nem progresso (`PosterTile`).
    return (
      <ul className={GRID}>
        {items.map((item) => (
          <li key={item.titleId}>
            <PosterTile
              href={`/titulo/${item.titleId}`}
              posterPath={item.posterPath}
              posterAlt={tt("poster", { title: item.title })}
            />
          </li>
        ))}
      </ul>
    );
  }
  if (view === "hidden") {
    return (
      <ul className={GRID}>
        {items.map((item) => (
          <li key={item.titleId}>
            <LibraryCard item={item} showStatus showSeen />
          </li>
        ))}
      </ul>
    );
  }
  if (view === "list") {
    return (
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.titleId}>
            <LibraryRow item={item} />
          </li>
        ))}
      </ul>
    );
  }
  const { series, movies } = groupLibrary(items);
  return (
    <div className="flex flex-col gap-8">
      {mediaType === "movie" ? null : (
        <LibrarySection
          title={mediaType ? undefined : t("series")}
          href={LIBRARY_TYPE_PATH.tv}
          groups={series}
          kind="tv"
        />
      )}
      {mediaType === "tv" ? null : (
        <LibrarySection
          title={mediaType ? undefined : t("movies")}
          href={LIBRARY_TYPE_PATH.movie}
          groups={movies}
          kind="movie"
        />
      )}
    </div>
  );
}

// Seção (Séries ou Filmes) com uma sub-lista por situação; some se vazia. Sem título nas telas de um tipo só, onde o
// título da página já diz qual é.
async function LibrarySection({
  title,
  href,
  groups,
  kind,
}: {
  title?: string;
  // Rota da biblioteca só desse tipo; o título vira o link (com chevron).
  href: string;
  groups: LibraryGroup[];
  kind: LibraryMedia;
}) {
  if (groups.length === 0) return null;
  const t = await getTranslations("LibraryPage");
  return (
    <section
      aria-labelledby={title ? `library-${kind}` : undefined}
      className="flex flex-col gap-4"
    >
      {title ? (
        <SectionHeader
          id={`library-${kind}`}
          title={title}
          href={href}
          linkLabel={t("seeAllIn", { section: title })}
        />
      ) : null}
      {groups.map(({ status, items }) => (
        <div key={status} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-muted-foreground">
            {t(
              `group.${status === "watched" && kind === "movie" ? "watchedMovie" : status}`,
            )}
          </h3>
          <ul className={GRID}>
            {items.map((item) => (
              <li key={item.titleId}>
                <LibraryCard item={item} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
