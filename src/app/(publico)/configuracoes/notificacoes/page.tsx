import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SettingsSection } from "@/components/settings-section";
import {
  ChannelCellText,
  ChannelSettingsRows,
} from "@/components/settings/channel-settings-rows";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { requireUser } from "@/app/_auth/session";
import { loadEmailPreferences } from "@/app/_email/preferences-queries";
import { BirthDateReminder } from "@/app/_privacy/birth-date-reminder";
import { NotificationChannelSwitches } from "@/app/_notifications/notification-channel-switches";
import { loadNotificationPreferences } from "@/app/_notifications/preferences-queries";

export const metadata: Metadata = {
  title: "Notificações · Configurações · Flomo",
};

// Os fixos e se cada um também chega por e-mail (#828).
const FIXED = [
  { key: "moderation", email: true },
  { key: "report", email: false },
  { key: "contest", email: true },
] as const;

export default async function NotificacoesPage() {
  const t = await getTranslations("notificacoesPreferencias");
  const columns = [t("channelApp"), t("channelEmail")];
  const always = (channel: string) => (
    <ChannelCellText
      text={t("alwaysOn")}
      spoken={`${channel}: ${t("alwaysOn")}`}
    />
  );
  return (
    <div className="flex flex-col gap-6">
      <Suspense
        fallback={
          <SettingsSection title={t("optionalTitle")}>
            <LoadingRegion>
              <FormSkeleton fields={2} />
            </LoadingRegion>
          </SettingsSection>
        }
      >
        <OptionalSection />
      </Suspense>
      <SettingsSection
        title={t("fixedTitle")}
        description={t("fixedDescription")}
      >
        <ChannelSettingsRows
          columns={columns}
          rows={FIXED.map(({ key, email }) => ({
            key,
            label: t(`fixed.${key}`),
            hint: t(`fixed.${key}Hint`),
            cells: [
              always(columns[0]),
              email ? (
                always(columns[1])
              ) : (
                <ChannelCellText key="dash" text="—" spoken={t("appOnly")} />
              ),
            ],
          }))}
        />
      </SettingsSection>
    </div>
  );
}

async function OptionalSection() {
  const user = await requireUser("/configuracoes/notificacoes");
  const [prefs, view, t] = await Promise.all([
    loadNotificationPreferences(user),
    loadEmailPreferences(user),
    getTranslations("notificacoesPreferencias"),
  ]);
  const option = (label: string, hint: string) => ({
    label: t(label),
    hint: t(hint),
  });
  return (
    <SettingsSection
      title={t("optionalTitle")}
      description={t("optionalDescription")}
    >
      {view.hasBirthDate ? null : (
        <BirthDateReminder
          text={t("emailReminder")}
          linkText={t("emailReminderLink")}
          href="/configuracoes/conta"
        />
      )}
      <NotificationChannelSwitches
        // Desligar as novidades pode mudar outro interruptor: recria a lista
        // quando o servidor devolve valores de e-mail diferentes.
        key={JSON.stringify(view.values)}
        app={prefs}
        email={view.eligible ? view.values : null}
        labels={{
          app: t("channelApp"),
          email: t("channelEmail"),
          options: {
            follow_request: option("followRequest", "followRequestHint"),
            new_follower: option("newFollower", "newFollowerHint"),
            follow_accepted: option("followAccepted", "followAcceptedHint"),
            comment_like: option("commentLike", "commentLikeHint"),
            idea_status: option("ideaStatus", "ideaStatusHint"),
            announcements: option("announcements", "announcementsHint"),
          },
          appOnly: t("appOnly"),
          emailOnly: t("emailOnly"),
          unavailable: t("emailUnavailable"),
          failed: t("failed"),
        }}
      />
    </SettingsSection>
  );
}
