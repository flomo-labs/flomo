import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { listIdeasAction, listMyIdeasAction } from "@/app/_ideas/actions";
import { getCurrentUser } from "@/app/_auth/session";
import { MarkRoadmapSeen } from "@/components/roadmap-seen";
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
    <Suspense fallback={null}>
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
        title={ROADMAP_TITLE}
        labels={t.raw("emBreve") as IdeaLabels}
      />
    </>
  );
}
