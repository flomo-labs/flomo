import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SettingsSection } from "@/components/settings-section";
import { SettingsRow, SettingsRows } from "@/components/settings-rows";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { requireUser } from "@/app/_auth/session";
import { NotificationPreferenceSwitches } from "@/app/_notifications/notification-preference-switches";
import { loadNotificationPreferences } from "@/app/_notifications/preferences-queries";

export const metadata: Metadata = {
  title: "Notificações · Configurações · Flomo",
};

const FIXED = ["moderation", "report", "contest"] as const;

export default async function NotificacoesPage() {
  const t = await getTranslations("notificacoesPreferencias");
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
        <SettingsRows>
          {FIXED.map((key) => (
            <SettingsRow key={key}>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="font-medium">{t(`fixed.${key}`)}</p>
                <p className="text-xs text-muted-foreground">
                  {t(`fixed.${key}Hint`)}
                </p>
              </div>
              <span className="text-sm text-muted-foreground">
                {t("alwaysOn")}
              </span>
            </SettingsRow>
          ))}
        </SettingsRows>
      </SettingsSection>
    </div>
  );
}

async function OptionalSection() {
  const user = await requireUser("/configuracoes/notificacoes");
  const [prefs, t] = await Promise.all([
    loadNotificationPreferences(user),
    getTranslations("notificacoesPreferencias"),
  ]);
  return (
    <SettingsSection
      title={t("optionalTitle")}
      description={t("optionalDescription")}
    >
      <NotificationPreferenceSwitches
        defaults={prefs}
        labels={{
          options: {
            follow_request: {
              label: t("followRequest"),
              hint: t("followRequestHint"),
            },
            new_follower: {
              label: t("newFollower"),
              hint: t("newFollowerHint"),
            },
            follow_accepted: {
              label: t("followAccepted"),
              hint: t("followAcceptedHint"),
            },
            comment_like: {
              label: t("commentLike"),
              hint: t("commentLikeHint"),
            },
            idea_status: {
              label: t("ideaStatus"),
              hint: t("ideaStatusHint"),
            },
          },
          failed: t("failed"),
        }}
      />
    </SettingsSection>
  );
}
