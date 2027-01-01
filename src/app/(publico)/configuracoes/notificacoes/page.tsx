import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { ListSkeleton } from "@/components/loading/list-skeleton";
import { SegmentedSkeleton } from "@/components/loading/segmented-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { requireUser } from "@/app/_auth/session";
import { loadEmailPreferences } from "@/app/_email/preferences-queries";
import { BirthDateReminder } from "@/app/_privacy/birth-date-reminder";
import { NotificationChannelSwitches } from "@/app/_notifications/notification-channel-switches";
import { loadNotificationPreferences } from "@/app/_notifications/preferences-queries";

export const metadata: Metadata = {
  title: "Notificações · Configurações · Flomo",
};

export default function NotificacoesPage() {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-section-title max-md:hidden">Notificações</h2>
      <Suspense
        fallback={
          <LoadingRegion className="flex flex-col gap-4">
            <SegmentedSkeleton className="md:max-w-sm" />
            <ListSkeleton rows={6} />
          </LoadingRegion>
        }
      >
        <Preferences />
      </Suspense>
    </div>
  );
}

async function Preferences() {
  const user = await requireUser("/configuracoes/notificacoes");
  const [prefs, view, t] = await Promise.all([
    loadNotificationPreferences(user),
    loadEmailPreferences(user),
    getTranslations("notificacoesPreferencias"),
  ]);
  const option = (key: string) => ({ label: t(key) });
  return (
    <>
      {view.hasBirthDate ? null : (
        <BirthDateReminder
          text={t("emailReminder")}
          linkText={t("emailReminderLink")}
          href="/configuracoes/conta"
        />
      )}
      <NotificationChannelSwitches
        app={prefs}
        email={view.eligible ? view.values : null}
        fixed={[
          {
            key: "moderation",
            label: t("fixed.moderation"),
            hints: [t("fixed.moderationHint"), t("fixed.contestHint")],
            email: true,
          },
          {
            key: "report",
            label: t("fixed.report"),
            hints: [t("fixed.reportHint")],
            email: false,
          },
        ]}
        labels={{
          app: t("channelApp"),
          email: t("channelEmail"),
          channels: t("channels"),
          optionalTitle: t("optionalTitle"),
          saved: t("saved"),
          fixedTitle: t("fixedTitle"),
          arrivesApp: t("arrivesApp"),
          arrivesBoth: t("arrivesBoth"),
          options: {
            follow_request: {
              ...option("followRequest"),
              app: t("followRequestHint"),
              email: t("followRequestEmailHint"),
            },
            new_follower: option("newFollower"),
            follow_accepted: option("followAccepted"),
            comment_like: option("commentLike"),
            idea_status: option("ideaStatus"),
            import_done: option("importDone"),
            announcements: {
              ...option("announcements"),
              email: t("announcementsHint"),
            },
          },
          unavailable: t("emailUnavailable"),
          failed: t("failed"),
        }}
      />
    </>
  );
}
