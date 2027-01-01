import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { requireUser } from "@/app/_auth/session";
import { shownMedals } from "@/app/_profile/medals";
import { loadProfilePage, profilePath } from "@/app/_profile/queries";
import { BackLink } from "@/components/back-link";
import { LoadingRegion } from "@/components/loading/loading-region";
import { BackHeaderSkeleton } from "@/components/loading/back-header-skeleton";
import { MedalGridSkeleton } from "@/components/loading/medal-grid-skeleton";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Medalhas · Flomo",
  robots: { index: false },
};

export default async function Page({
  params,
}: PageProps<"/perfil/[handle]/medalhas">) {
  const t = await getTranslations("Profile");
  return (
    <Suspense
      fallback={
        <LoadingRegion className="flex flex-col gap-6">
          <BackHeaderSkeleton title={t("medals")} />
          <MedalGridSkeleton />
        </LoadingRegion>
      }
    >
      <Content params={params} />
    </Suspense>
  );
}

// Medalhas em tamanho grande, em /@handle/medalhas. Quem não pode ver as
// medalhas no perfil também não as vê aqui.
async function Content({
  params,
}: Pick<PageProps<"/perfil/[handle]/medalhas">, "params">) {
  const { handle } = await params;
  const user = await requireUser(`${profilePath(handle)}/medalhas`);
  const result = await loadProfilePage(user, handle);
  if (!result.ok) notFound();
  const { profile, medals } = result.value;
  if (medals.length === 0) notFound();
  const t = await getTranslations("Profile");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={<BackLink fallbackHref={profilePath(profile.handle)} />}
        title={t("medals")}
      />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
        {(await shownMedals(medals)).map((medal) => (
          <Card
            key={medal.id}
            render={<li />}
            className="flex flex-col items-center gap-1 text-center"
          >
            <Image
              src={medal.image}
              alt=""
              width={768}
              height={768}
              unoptimized
              className="mb-1 size-20"
            />
            <h2 className="text-sm font-semibold">{medal.name}</h2>
            <p className="text-xs font-medium">{medal.kind}</p>
            <p className="text-xs text-muted-foreground">{medal.about}</p>
          </Card>
        ))}
      </ul>
    </div>
  );
}
