import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { requireUser } from "@/app/_auth/session";
import { featureEnabled } from "@/app/_early-access/feature";
import { ImportInvite } from "@/components/import/import-invite";
import { ScrollToTopButton } from "@/components/scroll-to-top-button";
import { LoadingRegion } from "@/components/loading/loading-region";
import { LibrarySkeleton } from "@/components/loading/library-skeleton";
import { Skeleton } from "@/components/ui/skeleton";
import { LibraryBrowser } from "./library-browser";
import { libraryRequest } from "./library-content";
import { readLibraryContent } from "./library-reads";
import {
  libraryHref,
  parseLibraryFilters,
  type LibraryType,
} from "./library-view";

export type LibrarySearchParams = Promise<{
  visao?: string | string[];
  situacao?: string | string[];
  q?: string | string[];
}>;

export async function libraryMetadata(): Promise<Metadata> {
  const t = await getTranslations("LibraryPage");
  return { title: `${t("title")} · Flomo`, description: t("description") };
}

// Tela da Biblioteca. As três rotas (tudo, séries, filmes) usam esta mesma
// tela; só muda o recorte com que ela abre.
export async function LibraryPage({
  type,
  searchParams,
}: {
  type: LibraryType;
  searchParams: LibrarySearchParams;
}) {
  const t = await getTranslations("Title");
  return (
    <>
      <Suspense
        fallback={
          <LoadingRegion className="flex flex-col gap-6">
            <Heading
              action={<Skeleton className="size-touch rounded-full" />}
            />
            <LibrarySkeleton />
          </LoadingRegion>
        }
      >
        <Body type={type} searchParams={searchParams} />
      </Suspense>
      <ScrollToTopButton label={t("backToTop")} />
    </>
  );
}

async function Heading({ action }: { action?: ReactNode }) {
  const t = await getTranslations("LibraryPage");
  return <PageHeader title={t("title")} action={action} />;
}

async function Body({
  type,
  searchParams,
}: {
  type: LibraryType;
  searchParams: LibrarySearchParams;
}) {
  const filters = parseLibraryFilters(type, await searchParams);
  // Confere o login antes de montar a tela.
  const user = await requireUser(libraryHref(filters));
  const [content, canImport, messages] = await Promise.all([
    readLibraryContent(user, libraryRequest(filters)),
    featureEnabled("importacao"),
    getMessages(),
  ]);
  if (content === null) {
    const t = await getTranslations("LibraryPage");
    return (
      <>
        <Heading />
        <p role="alert" className="text-destructive">
          {t("unavailable")}
        </p>
      </>
    );
  }
  const { LibraryPage: library, Title } = messages as unknown as Record<
    string,
    Record<string, string>
  >;
  return (
    // Só os textos que os cartões e os filtros usam no navegador.
    <NextIntlClientProvider
      messages={{ LibraryPage: library!, Title: { poster: Title!.poster! } }}
    >
      <LibraryBrowser
        initial={{ filters, content }}
        importAction={canImport ? <ImportInvite /> : undefined}
      />
    </NextIntlClientProvider>
  );
}
