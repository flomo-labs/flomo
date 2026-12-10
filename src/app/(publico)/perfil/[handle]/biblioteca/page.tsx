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

// Biblioteca de outra pessoa (#761), em /@handle/biblioteca: um tipo (séries
// ou filmes) e, se quiser, uma situação por vez, em páginas por cursor. Quem
// não pode ver lê o aviso, sem o motivo.
async function Content({
  params,
  searchParams,
}: Pick<PageProps<"/perfil/[handle]/biblioteca">, "params" | "searchParams">) {
  const { handle } = await params;
  const query = await searchParams;
  const kind = one(query.tipo) === "filmes" ? "filmes" : "series";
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
  const href = (next: {
    tipo?: string;
    situacao?: string;
    cursor?: string;
  }) => {
    const qs = new URLSearchParams();
    const tipo = next.tipo ?? kind;
    if (tipo !== "series") qs.set("tipo", tipo);
    if (next.situacao) qs.set("situacao", next.situacao);
    if (next.cursor) qs.set("cursor", next.cursor);
    const text = qs.toString();
    return text ? `${base}?${text}` : base;
  };

  const result = await loadPersonLibrary(user, {
    handle: profile.handle,
    mediaType: kind === "filmes" ? "movie" : "tv",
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
          <nav aria-label={t("personLibraryType")} className="flex gap-2">
            {(["series", "filmes"] as const).map((tipo) => (
              <Button
                key={tipo}
                variant={kind === tipo ? "default" : "outline"}
                size="sm"
                nativeButton={false}
                render={
                  <Link
                    href={href({ tipo })}
                    aria-current={kind === tipo ? "page" : undefined}
                  />
                }
              >
                {t(
                  tipo === "series"
                    ? "personLibrarySeries"
                    : "personLibraryMovies",
                )}
              </Button>
            ))}
          </nav>
          <nav
            aria-label={t("personLibraryStatus")}
            className="flex flex-wrap gap-2"
          >
            <Button
              variant={status ? "outline" : "secondary"}
              size="sm"
              nativeButton={false}
              render={
                <Link
                  href={href({})}
                  aria-current={status ? undefined : "page"}
                />
              }
            >
              {t("personLibraryAll")}
            </Button>
            {STATUS_ORDER.map((s) => (
              <Button
                key={s}
                variant={status === s ? "secondary" : "outline"}
                size="sm"
                nativeButton={false}
                render={
                  <Link
                    href={href({ situacao: s })}
                    aria-current={status === s ? "page" : undefined}
                  />
                }
              >
                {tl(
                  `group.${s === "watched" && kind === "filmes" ? "watchedMovie" : s}`,
                )}
              </Button>
            ))}
          </nav>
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
