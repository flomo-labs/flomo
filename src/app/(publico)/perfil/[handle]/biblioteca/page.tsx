import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireUser } from "@/app/_auth/session";
import { libraryRequest } from "@/app/_library/library-content";
import { PersonLibraryBrowser } from "@/app/_profile/person-library-browser";
import { readPersonLibraryContent } from "@/app/_profile/person-library-queries";
import { parsePersonLibraryFilters } from "@/app/_profile/person-library-view";
import { loadProfilePage, profilePath } from "@/app/_profile/queries";
import { BackLink } from "@/components/back-link";
import { LoadingRegion } from "@/components/loading/loading-region";
import { BackHeaderSkeleton } from "@/components/loading/back-header-skeleton";
import { LibrarySkeleton } from "@/components/loading/library-skeleton";
import { PageHeader } from "@/components/page-header";
import { ScrollToTopButton } from "@/components/scroll-to-top-button";
import { PersonLibraryNotice } from "@/app/_profile/person-library-notice";

// O título não cita o nome: o perfil pode ser privado.
export const metadata: Metadata = {
  title: "Biblioteca · Flomo",
  robots: { index: false },
};

export default function Page({
  params,
  searchParams,
}: PageProps<"/perfil/[handle]/biblioteca">) {
  return (
    <Suspense
      fallback={
        <LoadingRegion className="flex flex-col gap-6">
          <BackHeaderSkeleton />
          <LibrarySkeleton />
        </LoadingRegion>
      }
    >
      <Content params={params} searchParams={searchParams} />
    </Suspense>
  );
}

// Biblioteca de outra pessoa (#761), em /@handle/biblioteca, com o desenho da
// própria: visão geral e listas em lotes. Quem não pode ver lê o aviso, sem o
// motivo.
async function Content({
  params,
  searchParams,
}: Pick<PageProps<"/perfil/[handle]/biblioteca">, "params" | "searchParams">) {
  const { handle } = await params;
  const filters = parsePersonLibraryFilters(await searchParams);

  const user = await requireUser(`${profilePath(handle)}/biblioteca`);
  const profileResult = await loadProfilePage(user, handle);
  if (!profileResult.ok) notFound();
  const { profile } = profileResult.value;
  const t = await getTranslations("Profile");
  const name = profile.displayName ?? `@${profile.handle}`;
  const profileHref = profilePath(profile.handle);

  const content = await readPersonLibraryContent(
    user,
    profile.handle,
    libraryRequest(filters),
  );

  if (!content || content.kind === "closed") {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          back={<BackLink fallbackHref={profileHref} />}
          title={t("personLibraryTitle", { name })}
        />
        {content ? (
          <PersonLibraryNotice title={t("personLibraryClosed")} />
        ) : (
          <p role="alert" className="text-destructive">
            {t("personLibraryUnavailable")}
          </p>
        )}
      </div>
    );
  }

  const messages = (await getMessages()) as unknown as Record<
    string,
    Record<string, string>
  >;
  const profileMessages = Object.fromEntries(
    [
      "personLibraryTitle",
      "personLibraryEmpty",
      "personLibraryClosed",
      "personRating",
    ].map((key) => [key, messages.Profile![key]!]),
  );

  return (
    <>
      {/* Só os textos que a tela usa no navegador. */}
      <NextIntlClientProvider
        messages={{
          LibraryPage: messages.LibraryPage!,
          Title: { poster: messages.Title!.poster! },
          Profile: profileMessages,
        }}
      >
        <PersonLibraryBrowser
          key={profile.handle}
          initial={{ filters, content }}
          handle={profile.handle}
          name={name}
          profileHref={profileHref}
        />
      </NextIntlClientProvider>
      <ScrollToTopButton
        label={(await getTranslations("Title"))("backToTop")}
      />
    </>
  );
}
