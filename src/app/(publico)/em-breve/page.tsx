import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { listIdeasAction, listMyIdeasAction } from "@/app/_ideas/actions";
import { getCurrentUser } from "@/app/_auth/session";
import { MarkRoadmapSeen } from "@/components/roadmap-seen";
import { BackHeaderSkeleton } from "@/components/loading/back-header-skeleton";
import { ListSkeleton } from "@/components/loading/list-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { SegmentedSkeleton } from "@/components/loading/segmented-skeleton";
import { IdeaBoard } from "@/components/roadmap/idea-board";
import type { IdeaLabels } from "@/components/roadmap/labels";
import { ROADMAP_PATH, ROADMAP_TITLE } from "@/content/roadmap-link";

export const metadata: Metadata = {
  title: ROADMAP_TITLE,
  description: "O que está em desenvolvimento e as ideias da comunidade.",
};

// Roadmap público (#266): lê do banco (#265). Visitante vê tudo, votar e
// sugerir exigem login.
export default function EmBrevePage() {
  return (
    <Suspense
      fallback={
        <LoadingRegion className="flex flex-col gap-4">
          <BackHeaderSkeleton title="O que vem por aí" />
          <SegmentedSkeleton className="md:max-w-md" />
          <ListSkeleton rows={4} />
        </LoadingRegion>
      }
    >
      <EmBreve />
    </Suspense>
  );
}

async function EmBreve() {
  const [user, t, first] = await Promise.all([
    getCurrentUser(),
    getTranslations(),
    listIdeasAction({}),
  ]);
  const mine = user ? await listMyIdeasAction() : null;
  return (
    <>
      <MarkRoadmapSeen />
      <IdeaBoard
        initial={first.ok ? first.value : { items: [], nextCursor: null }}
        initialError={!first.ok}
        mine={mine?.ok ? mine.value : null}
        loggedIn={user !== null}
        loginHref={`/entrar?next=${encodeURIComponent(ROADMAP_PATH)}`}
        // No topo da tela o nome sai sem "no Flomo", para caber numa linha.
        title="O que vem por aí"
        labels={t.raw("emBreve") as IdeaLabels}
      />
    </>
  );
}
