import { getTranslations } from "next-intl/server";
import { POSTER_GRID_CLASS } from "@/components/catalog/poster-grid";
import { LibraryProgress } from "@/components/catalog/library-progress";
import { PosterRow } from "@/components/catalog/poster-row";
import { PosterTile } from "@/components/catalog/poster-tile";
import { SectionHeader } from "@/components/section-header";
import {
  groupLibrary,
  type LibraryGroup,
} from "@/domain/library/library-groups";
import { progressTone } from "@/domain/library/progress-tone";
import type { PersonLibraryItem } from "@/domain/library/person-library";
import { formatStars } from "@/domain/rating/format";
import { PersonLibraryCard } from "./person-library-card";

export type PersonLibraryView = "grouped" | "posters" | "list";

// As três visões da biblioteca de outra pessoa (#761), como na própria
// Biblioteca. Da biblioteca de outra pessoa saem só título,
// situação, a porcentagem de andamento da série e, no filme, a nota (se ela
// deixou as notas visíveis).
export async function PersonLibraryItems({
  view,
  items,
  mediaType,
}: {
  view: PersonLibraryView;
  items: PersonLibraryItem[];
  mediaType?: "tv" | "movie";
}) {
  if (view === "posters") {
    // Mosaico: só os pôsteres (`PosterTile`).
    return (
      <ul className={POSTER_GRID_CLASS}>
        {items.map((item) => (
          <li key={item.titleId}>
            <PersonPoster item={item} />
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
            <PersonLibraryRow item={item} />
          </li>
        ))}
      </ul>
    );
  }
  const { series, movies } = groupLibrary(items);
  return (
    <div className="flex flex-col gap-8">
      {mediaType === "movie" ? null : (
        <PersonSection
          title={mediaType ? undefined : "series"}
          groups={series}
          kind="tv"
        />
      )}
      {mediaType === "tv" ? null : (
        <PersonSection
          title={mediaType ? undefined : "movies"}
          groups={movies}
          kind="movie"
        />
      )}
    </div>
  );
}

async function PersonPoster({ item }: { item: PersonLibraryItem }) {
  const t = await getTranslations("Title");
  return (
    <PosterTile
      href={`/titulo/${item.titleId}`}
      posterPath={item.posterPath}
      posterAlt={t("poster", { title: item.title })}
    />
  );
}

async function PersonLibraryRow({ item }: { item: PersonLibraryItem }) {
  const t = await getTranslations();
  const parts = [t(`LibraryPage.status.${item.status}`)];
  if (item.halfStars !== null) {
    parts.push(
      t("Profile.personRating", { stars: formatStars(item.halfStars) }),
    );
  }
  return (
    <PosterRow
      href={`/titulo/${item.titleId}`}
      posterPath={item.posterPath}
      posterAlt={t("Title.poster", { title: item.title })}
      size="sm"
      centered
    >
      <span className="line-clamp-2 text-sm font-medium break-words">
        {item.title}
      </span>
      {item.progressPercent !== null ? (
        <LibraryProgress
          value={item.progressPercent}
          tone={progressTone(item.status, item.seriesEnded)}
          label={t("LibraryPage.progressLabel", { title: item.title })}
        />
      ) : null}
      <span className="text-xs text-muted-foreground">{parts.join(" · ")}</span>
    </PosterRow>
  );
}

// Seção (Séries ou Filmes) com uma sub-lista por situação; some se vazia. Sem
// título quando a tela é de um tipo só.
async function PersonSection({
  title,
  groups,
  kind,
}: {
  title?: "series" | "movies";
  groups: LibraryGroup<PersonLibraryItem>[];
  kind: "tv" | "movie";
}) {
  if (groups.length === 0) return null;
  const t = await getTranslations("LibraryPage");
  return (
    <section
      aria-labelledby={title ? `person-library-${kind}` : undefined}
      className="flex flex-col gap-4"
    >
      {title ? (
        <SectionHeader id={`person-library-${kind}`} title={t(title)} />
      ) : null}
      {groups.map(({ status, items }) => (
        <div key={status} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-muted-foreground">
            {t(
              `group.${status === "watched" && kind === "movie" ? "watchedMovie" : status}`,
            )}
          </h3>
          <ul className={POSTER_GRID_CLASS}>
            {items.map((item) => (
              <li key={item.titleId}>
                <PersonLibraryCard item={item} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
