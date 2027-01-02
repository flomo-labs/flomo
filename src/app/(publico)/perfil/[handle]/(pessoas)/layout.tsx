import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { requireUser } from "@/app/_auth/session";
import { loadFollowCounts } from "@/app/_follow/queries";
import { loadProfilePage, profilePath } from "@/app/_profile/queries";
import { BackLink } from "@/components/back-link";
import { FollowTabs } from "@/components/follow/follow-tabs";
import { BackHeaderSkeleton } from "@/components/loading/back-header-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { SegmentedSkeleton } from "@/components/loading/segmented-skeleton";
import { PageHeader } from "@/components/page-header";

// Cabeçalho e abas de Seguidores e Seguindo (#1229): ficam parados na troca
// de aba, só a lista muda.
export default function Layout({
  children,
  params,
}: LayoutProps<"/perfil/[handle]">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense
        fallback={
          <LoadingRegion className="flex flex-col gap-6">
            <BackHeaderSkeleton />
            <SegmentedSkeleton className="md:max-w-sm" />
          </LoadingRegion>
        }
      >
        <Header params={params} />
      </Suspense>
      {children}
    </div>
  );
}

async function Header({
  params,
}: Pick<LayoutProps<"/perfil/[handle]">, "params">) {
  const { handle } = await params;
  const user = await requireUser(`${profilePath(handle)}/seguidores`);
  const result = await loadProfilePage(user, handle);
  if (!result.ok) notFound();
  const { profile } = result.value;
  const counts = profile.canSeeDetails
    ? await loadFollowCounts(user, profile.id)
    : null;
  const t = await getTranslations("seguidores");
  return (
    <>
      <PageHeader
        back={<BackLink fallbackHref={profilePath(profile.handle)} />}
        title={profile.displayName ?? `@${profile.handle}`}
      />
      {counts ? (
        <FollowTabs
          basePath={profilePath(profile.handle)}
          label={t("countsLabel")}
          followers={`${counts.followers} ${t("followersLabel", { count: counts.followers })}`}
          following={`${counts.following} ${t("followingLabel", { count: counts.following })}`}
        />
      ) : null}
    </>
  );
}
