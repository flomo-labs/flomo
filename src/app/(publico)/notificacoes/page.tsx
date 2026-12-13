import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/app/_auth/session";
import { loadNotificationsLabels } from "@/app/_notifications/labels";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { NotificationsPageList } from "@/components/notifications/notifications-page-list";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Notificações · Flomo" };

export default function NotificationsPage() {
  return (
    <Suspense
      fallback={
        <LoadingRegion>
          <FormSkeleton fields={3} />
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
      <PageHeader title={labels.title} />
      <NotificationsPageList labels={labels} />
    </>
  );
}
