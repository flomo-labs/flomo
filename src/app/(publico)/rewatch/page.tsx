import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getCast } from "@/app/_catalog/gateway";
import { getOwnProfile } from "@/app/_profile/queries";
import { loadYearRecap } from "@/app/_recap/queries";
import { requireRewatchSeason } from "@/app/_recap/season";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { EmptyTv } from "@/components/illustrations/empty-tv";
import { PageHeader } from "@/components/page-header";
import { RewatchBlocks } from "@/components/rewatch/blocks/rewatch-blocks";
import { dayLabel, rewatchText } from "@/components/rewatch/format";
import { RewatchHero } from "@/components/rewatch/rewatch-hero";
import { reactionLabels } from "@/components/rewatch/reaction-labels";
import { RewatchLoading } from "@/components/rewatch/rewatch-loading";
import { playerLabels } from "@/components/rewatch/player/player-labels";
import { StoryPlayer } from "@/components/rewatch/player/story-player";
import { rewatchShareLabels } from "@/components/rewatch/share/rewatch-share-labels";
import { buildStories } from "@/components/rewatch/stories/build-stories";
import { storyPosters } from "@/components/rewatch/stories/select-stories";
import { Button } from "@/components/ui/button";
import type { YearRecap } from "@/domain/recap/get-year-recap";

export const metadata: Metadata = {
  title: "Rewatch · Flomo",
  robots: { index: false },
};

export default function RewatchPage() {
  return (
    <Suspense fallback={<RewatchLoading />}>
      <Rewatch />
    </Suspense>
  );
}

// Rewatch (#460): o ano do próprio usuário em blocos. Sem nenhum registro no
// ano, só o convite.
async function Rewatch() {
  const { user, year, lastDay } = await requireRewatchSeason("/rewatch");
  const [text, names, profile, recap] = await Promise.all([
    rewatchText(),
    reactionLabels(),
    // O nome só enfeita a abertura dos stories.
    getOwnProfile(user).catch(() => null),
    loadYearRecap(user, year),
  ]);
  const { t } = text;
  if (!recap?.watchTime) {
    return (
      <>
        <PageHeader title={t("title")} back={<BackLink />} />
        {recap ? (
          <EmptyState
            title={t("empty.title")}
            description={t("empty.description")}
            icon={<EmptyTv className="size-28" />}
            action={
              <Button render={<Link href="/descobrir" />} nativeButton={false}>
                {t("empty.action")}
              </Button>
            }
          />
        ) : (
          <p role="alert" className="text-destructive">
            {t("loadError")}
          </p>
        )}
      </>
    );
  }
  const stories = buildStories({
    recap,
    text,
    name: profile?.displayName?.trim().split(/\s+/)[0] || null,
    names,
    cast: await creditsCast(recap.character),
  });
  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <BackLink />
      <RewatchHero text={text} year={year} lastDay={dayLabel(lastDay)}>
        <StoryPlayer
          stories={stories}
          posters={storyPosters(recap)}
          labels={playerLabels(text, year, stories)}
          share={rewatchShareLabels(text, "open")}
        />
      </RewatchHero>
      <RewatchBlocks recap={recap} text={text} />
    </div>
  );
}

// Elenco do título do personagem do ano, para os créditos do story. Sem ele,
// os créditos saem só com o personagem.
async function creditsCast(character: YearRecap["character"]) {
  if (!character) return [];
  const cast = await getCast({ titleId: character.title.titleId });
  return cast.ok ? cast.value : [];
}
