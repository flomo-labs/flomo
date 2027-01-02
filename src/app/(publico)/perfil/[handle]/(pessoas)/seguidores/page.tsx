import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { FollowListPage } from "@/app/_follow/follow-list-page";
import { LoadingRegion } from "@/components/loading/loading-region";
import { BackHeaderSkeleton } from "@/components/loading/back-header-skeleton";
import { PersonListSkeleton } from "@/components/loading/person-list-skeleton";

// O título não cita o nome: o perfil pode ser privado.
export const metadata: Metadata = {
  title: "Seguidores · Flomo",
  robots: { index: false },
};

export default async function Page({
  params,
}: PageProps<"/perfil/[handle]/seguidores">) {
  const t = await getTranslations("seguidores");
  return (
    <Suspense
      fallback={
        <LoadingRegion className="flex flex-col gap-6">
          <BackHeaderSkeleton title={t("followersTitle")} />
          <PersonListSkeleton badge />
        </LoadingRegion>
      }
    >
      <Content params={params} />
    </Suspense>
  );
}

async function Content({
  params,
}: Pick<PageProps<"/perfil/[handle]/seguidores">, "params">) {
  const { handle } = await params;
  return <FollowListPage kind="followers" handle={handle} />;
}
