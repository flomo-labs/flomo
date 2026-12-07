import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { BackLink } from "@/components/back-link";
import { RoadmapList } from "@/components/roadmap-list";
import { MarkRoadmapSeen } from "@/components/roadmap-seen";
import { roadmap } from "@/content/roadmap";
import { ROADMAP_TITLE } from "@/content/roadmap-link";

export const metadata: Metadata = {
  title: ROADMAP_TITLE,
  description: "O que está planejado para chegar ao Flomo.",
};

export default function EmBrevePage() {
  return (
    <>
      <MarkRoadmapSeen />
      <PageHeader
        back={<BackLink fallbackHref="/" />}
        title={ROADMAP_TITLE}
        description="O que está planejado, na ordem aproximada em que deve chegar. Itens “planejados” já têm lugar no nosso caminho; os “em estudo” ainda podem mudar ou não sair."
      />
      <RoadmapList items={roadmap} />
    </>
  );
}
