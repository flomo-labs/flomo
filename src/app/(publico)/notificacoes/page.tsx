import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/app/_auth/session";
import { BackLink } from "@/components/back-link";
import { loadNotificationsLabels } from "@/app/_notifications/labels";
import { ListSkeleton } from "@/components/loading/list-skeleton";
import { BackHeaderSkeleton } from "@/components/loading/back-header-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { NotificationsPageList } from "@/components/notifications/notifications-page-list";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Notificações · Flomo" };

export default function NotificationsPage() {
  return (
    <Suspense
      fallback={
        <LoadingRegion className="flex flex-col gap-6">
          <BackHeaderSkeleton title="Notificações" />
          <ListSkeleton />
        </LoadingRegion>
      }
    >
      <Notifications />
    </Suspense>
  );
}

async function Notifications() {
  await requireUser("/notificacoes");
  const labels = await loadNotificationsLabels();
  return (
    <>
      <PageHeader
        back={<BackLink fallbackHref="/seguintes" />}
        title={labels.title}
      />
      <NotificationsPageList labels={labels} />
    </>
  );
}
