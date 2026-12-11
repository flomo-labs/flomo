import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireUser } from "@/app/_auth/session";
import { PersonLibraryCard } from "@/app/_profile/person-library-card";
import { loadPersonLibrary } from "@/app/_profile/person-library-queries";
import { loadProfilePage, profilePath } from "@/app/_profile/queries";
import { BackLink } from "@/components/back-link";
import { LoadingRegion } from "@/components/loading/loading-region";
import { PosterGridSkeleton } from "@/components/loading/poster-grid-skeleton";
import { PageHeader } from "@/components/page-header";
import {
  PersonLibraryFilters,
  type PersonLibraryKind,
} from "@/components/profile/person-library-filters";
import { Button } from "@/components/ui/button";
import { LIBRARY_STATUSES, type LibraryStatus } from "@/domain/library/values";

// O título não cita o nome: o perfil pode ser privado.
export const metadata: Metadata = {
  title: "Biblioteca · Flomo",
  robots: { index: false },
};

const STATUS_ORDER: readonly LibraryStatus[] = [
  "watching",
  "watchlist",
  "paused",
  "dropped",
  "watched",
];

export default function Page({
  params,
  searchParams,
}: PageProps<"/perfil/[handle]/biblioteca">) {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <PosterGridSkeleton count={12} />
        </LoadingRegion>
      }
    >
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

// Biblioteca de outra pessoa (#761), em /@handle/biblioteca: tudo, só séries
// ou só filmes (segmentado) e, se quiser, uma situação por vez, em páginas por cursor. Quem
// não pode ver lê o aviso, sem o motivo.
async function Content({
  params,
  searchParams,
}: Pick<PageProps<"/perfil/[handle]/biblioteca">, "params" | "searchParams">) {
  const { handle } = await params;
  const query = await searchParams;
  const tipo = one(query.tipo);
  const kind: PersonLibraryKind =
    tipo === "filmes" || tipo === "series" ? tipo : "tudo";
  const statusRaw = one(query.situacao);
  const status = (LIBRARY_STATUSES as readonly string[]).includes(
    statusRaw ?? "",
  )
    ? (statusRaw as LibraryStatus)
    : undefined;
  const cursor = one(query.cursor);

  const user = await requireUser(`${profilePath(handle)}/biblioteca`);
  const profileResult = await loadProfilePage(user, handle);
  if (!profileResult.ok) notFound();
  const { profile } = profileResult.value;
  const t = await getTranslations("Profile");
  const tl = await getTranslations("LibraryPage");
  const name = profile.displayName ?? `@${profile.handle}`;
  const base = `${profilePath(profile.handle)}/biblioteca`;
  const href = (next: { situacao?: string; cursor?: string }) => {
    const qs = new URLSearchParams();
    if (kind !== "tudo") qs.set("tipo", kind);
    if (next.situacao) qs.set("situacao", next.situacao);
    if (next.cursor) qs.set("cursor", next.cursor);
    const text = qs.toString();
    return text ? `${base}?${text}` : base;
  };

  const result = await loadPersonLibrary(user, {
    handle: profile.handle,
    mediaType:
      kind === "filmes" ? "movie" : kind === "series" ? "tv" : undefined,
    status,
    cursor,
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={<BackLink fallbackHref={profilePath(profile.handle)} />}
        title={t("personLibraryTitle", { name })}
      />
      {!result || !result.ok ? (
        <p role="alert" className="text-destructive">
          {t("personLibraryUnavailable")}
        </p>
      ) : !result.value.visible ? (
        <p className="text-muted-foreground">{t("personLibraryClosed")}</p>
      ) : (
        <>
          <PersonLibraryFilters
            base={base}
            kind={kind}
            status={status}
            kindOptions={[
              { value: "tudo", label: t("personLibraryEverything") },
              { value: "series", label: t("personLibrarySeries") },
              { value: "filmes", label: t("personLibraryMovies") },
            ]}
            statusOptions={[
              { value: "", label: t("personLibraryAll") },
              ...STATUS_ORDER.map((s) => ({
                value: s,
                label: tl(
                  `group.${s === "watched" && kind === "filmes" ? "watchedMovie" : s}`,
                ),
              })),
            ]}
            labels={{
              kind: t("personLibraryType"),
              filter: t("personLibraryFilter"),
              status: t("personLibraryStatus"),
            }}
          />
          {result.value.items.length === 0 ? (
            <p className="text-muted-foreground">{t("personLibraryEmpty")}</p>
          ) : (
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
              {result.value.items.map((item) => (
                <li key={item.titleId}>
                  <PersonLibraryCard item={item} showStatus={!status} />
                </li>
              ))}
            </ul>
          )}
          {result.value.nextCursor ? (
            <div className="flex justify-center">
              <Button
                variant="outline"
                nativeButton={false}
                render={
                  <Link
                    href={href({
                      situacao: status,
                      cursor: result.value.nextCursor,
                    })}
                  />
                }
              >
                {t("personLibraryNext")}
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
