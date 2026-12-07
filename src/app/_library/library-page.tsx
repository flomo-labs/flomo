import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireUser } from "@/app/_auth/session";
import { ScrollToTopButton } from "@/components/scroll-to-top-button";
import { LoadingRegion } from "@/components/loading/loading-region";
import { PosterGridSkeleton } from "@/components/loading/poster-grid-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { LibraryViews } from "./library-list";
import { LIBRARY_TYPE_PATH, type LibraryType } from "./library-view";

export async function libraryMetadata(): Promise<Metadata> {
  const t = await getTranslations("LibraryPage");
  return { title: `${t("title")} · Flomo`, description: t("description") };
}

// Tela da Biblioteca. As três rotas (tudo, séries, filmes) usam esta mesma
// tela; só muda o recorte com que ela abre.
export async function LibraryPage({ type }: { type: LibraryType }) {
  const t = await getTranslations("Title");
  return (
    <>
      <Heading />
      <Suspense
        fallback={
          <LoadingRegion className="flex flex-col gap-6">
            <Skeleton className="h-control w-64 rounded-full" />
            <PosterGridSkeleton />
          </LoadingRegion>
        }
      >
        <Body type={type} />
      </Suspense>
      <ScrollToTopButton label={t("backToTop")} />
    </>
  );
}

async function Heading() {
  const t = await getTranslations("LibraryPage");
  return <PageHeader title={t("title")} />;
}

async function Body({ type }: { type: LibraryType }) {
  const path = LIBRARY_TYPE_PATH[type];
  // Confere o login antes de montar a tela.
  await requireUser(path);
  return <LibraryViews path={path} initialType={type} />;
}
