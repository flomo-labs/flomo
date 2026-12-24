import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAdminSection } from "@/app/_early-access/admin";
import { loadIdeaQueueAction } from "@/app/_ideas/actions";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { IdeaModeration } from "@/components/moderation/idea-moderation";
import type { IdeaModerationLabels } from "@/components/moderation/labels";
import type { QueuedIdea } from "@/domain/idea/ports";

export default function IdeasAdminPage() {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <FormSkeleton fields={3} />
        </LoadingRegion>
      }
    >
      <IdeasAdmin />
    </Suspense>
  );
}

// A ordem manual vale para a página inteira, então as publicadas vêm todas.
async function loadPublished(): Promise<QueuedIdea[] | null> {
  const items: QueuedIdea[] = [];
  let offset: number | null = 0;
  while (offset !== null) {
    const page: Awaited<ReturnType<typeof loadIdeaQueueAction>> =
      await loadIdeaQueueAction({ status: "published", offset });
    if (!page.ok) return null;
    items.push(...page.value.items);
    offset = page.value.nextOffset;
  }
  return items;
}

async function IdeasAdmin() {
  await requireAdminSection("ideias");
  const [pending, published, t] = await Promise.all([
    loadIdeaQueueAction({ status: "pending_review" }),
    loadPublished(),
    getTranslations("moderacao"),
  ]);
  // Sem a permissão `ideas` o banco recusa: a rota se comporta como inexistente.
  if (!pending.ok || !published) notFound();
  return (
    <IdeaModeration
      pending={pending.value.items}
      hasMorePending={pending.value.nextOffset !== null}
      published={published}
      labels={t.raw("ideias") as IdeaModerationLabels}
    />
  );
}
