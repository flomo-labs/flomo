import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { openSeasonRecap } from "@/app/_recap/queries";
import { requireRewatchSeason } from "@/app/_recap/season";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { Figures } from "@/components/rewatch/blocks/figures";
import { RewatchCard } from "@/components/rewatch/blocks/rewatch-card";
import { rewatchText } from "@/components/rewatch/format";
import { reactionLabels } from "@/components/rewatch/reaction-labels";
import { RewatchDisplay } from "@/components/rewatch/rewatch-display";
import { RewatchLoading } from "@/components/rewatch/rewatch-loading";
import { RewatchShare } from "@/components/rewatch/share/rewatch-share";
import { rewatchShareLabels } from "@/components/rewatch/share/rewatch-share-labels";
import { Insignia } from "@/components/rewatch/viewer-profile/insignia";
import { profileEvidence } from "@/components/rewatch/viewer-profile/profile-evidence";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Seu perfil no Rewatch · Flomo",
  robots: { index: false },
};

export default function RewatchProfilePage() {
  return (
    <Suspense fallback={<RewatchLoading />}>
      <RewatchProfile />
    </Suspense>
  );
}

// Perfil de espectador do ano: o que é e por que é o da pessoa. Sem perfil
// definido, leva à lista dos dez.
async function RewatchProfile() {
  const { user, year } = await requireRewatchSeason("/rewatch/perfil");
  const recap = await openSeasonRecap(user, year);
  if (!recap?.profile) redirect("/rewatch/perfis");
  const text = await rewatchText();
  const reactions = await reactionLabels();
  const { t } = text;
  const { id } = recap.profile;
  return (
    <div className="flex w-full max-w-2xl flex-col gap-4">
      <PageHeader
        title={t("profile.label", { year })}
        back={<BackLink fallbackHref="/rewatch" />}
      />
      <section
        data-rewatch-tone="plum"
        className="flex flex-col gap-4 rounded-card bg-rewatch p-6 text-rewatch-foreground"
      >
        <Insignia id={id} size="lg" className="size-26" />
        <div className="@container flex flex-col gap-3">
          <RewatchDisplay as="h2" size="xl">
            {t("profile.name", { name: t(`profile.list.${id}.name`) })}
          </RewatchDisplay>
          <p className="text-lg font-bold">{t(`profile.list.${id}.phrase`)}</p>
        </div>
      </section>
      <RewatchCard label={t("profile.what")}>
        <p>{t(`profile.list.${id}.about`)}</p>
      </RewatchCard>
      <RewatchCard label={t("profile.why")}>
        <Figures
          accent
          items={profileEvidence(recap, text, (r) => reactions[r])}
        />
      </RewatchCard>
      <RewatchShare labels={rewatchShareLabels(text, "openProfile")} />
      <Button
        variant="secondary"
        size="lg"
        render={<Link href="/rewatch/perfis" />}
        nativeButton={false}
      >
        {t("profile.all")}
      </Button>
    </div>
  );
}
