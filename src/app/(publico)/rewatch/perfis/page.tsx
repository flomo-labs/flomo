import type { Metadata } from "next";
import { Suspense } from "react";
import { openSeasonRecap } from "@/app/_recap/queries";
import { requireRewatchSeason } from "@/app/_recap/season";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { rewatchText } from "@/components/rewatch/format";
import { RewatchLoading } from "@/components/rewatch/rewatch-loading";
import { ProfileList } from "@/components/rewatch/viewer-profile/profile-list";

export const metadata: Metadata = {
  title: "Os dez perfis do Rewatch · Flomo",
  robots: { index: false },
};

export default function RewatchProfilesPage() {
  return (
    <Suspense fallback={<RewatchLoading />}>
      <RewatchProfiles />
    </Suspense>
  );
}

async function RewatchProfiles() {
  const { user, year } = await requireRewatchSeason("/rewatch/perfis");
  const recap = await openSeasonRecap(user, year);
  const text = await rewatchText();
  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      <PageHeader
        title={text.t("profile.allTitle")}
        back={<BackLink fallbackHref="/rewatch" />}
      />
      <ProfileList text={text} own={recap?.profile?.id ?? null} />
    </div>
  );
}
