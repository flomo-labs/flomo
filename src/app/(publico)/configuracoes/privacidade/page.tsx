import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SettingsSection } from "@/components/settings-section";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { requireUser } from "@/app/_auth/session";
import { loadBlockedPeople } from "@/app/_block/queries";
import { BlockedList } from "@/components/block/blocked-list";
import { featureEnabled } from "@/app/_early-access/feature";
import { ActivityShareSwitches } from "@/app/_privacy/activity-share-switches";
import { LibraryShareSwitches } from "@/app/_privacy/library-share-switches";
import {
  loadActivityPrivacy,
  loadLibraryPrivacy,
} from "@/app/_privacy/queries";

export const metadata: Metadata = {
  title: "Privacidade · Configurações · Flomo",
};

export default function PrivacidadePage() {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={null}>
        <LibraryPrivacy />
      </Suspense>
      <Suspense fallback={null}>
        <ActivityPrivacy />
      </Suspense>
      <BlockedPeopleSection />
    </div>
  );
}

// Biblioteca no perfil (#760): vale para todos, sem acesso antecipado.
async function LibraryPrivacy() {
  const user = await requireUser("/configuracoes/privacidade");
  const [view, t] = await Promise.all([
    loadLibraryPrivacy(user),
    getTranslations("bibliotecaPrivacidade"),
  ]);
  return (
    <SettingsSection
      title={t("sectionTitle")}
      description={t("sectionDescription")}
    >
      <LibraryShareSwitches
        defaults={view.sharing}
        hasBirthDate={view.hasBirthDate}
        accountHref="/configuracoes/conta"
        labels={{
          options: {
            open: { label: t("open"), hint: t("openHint") },
            ratings: { label: t("ratings"), hint: t("ratingsHint") },
          },
          reminder: t("reminder"),
          reminderLink: t("reminderLink"),
          failed: t("failed"),
        }}
      />
    </SettingsSection>
  );
}

// Atividade compartilhada com quem segue (#721): só para quem tem a
// funcionalidade `atividade-amigos` liberada (acesso antecipado).
async function ActivityPrivacy() {
  const user = await requireUser("/configuracoes/privacidade");
  if (!(await featureEnabled("atividade-amigos"))) return null;
  const [view, t] = await Promise.all([
    loadActivityPrivacy(user),
    getTranslations("atividadePrivacidade"),
  ]);
  return (
    <SettingsSection
      title={t("sectionTitle")}
      description={t("sectionDescription")}
    >
      <ActivityShareSwitches
        defaults={view.sharing}
        hasBirthDate={view.birthDate !== null}
        accountHref="/configuracoes/conta"
        labels={{
          options: {
            watched: { label: t("watched"), hint: t("watchedHint") },
            ratings: { label: t("ratings"), hint: t("ratingsHint") },
            likes: { label: t("likes"), hint: t("likesHint") },
            comments: { label: t("comments"), hint: t("commentsHint") },
          },
          reminder: t("reminder"),
          reminderLink: t("reminderLink"),
          failed: t("failed"),
        }}
      />
    </SettingsSection>
  );
}

function BlockedPeopleSection() {
  return (
    <Suspense
      fallback={
        <SettingsSection title="Pessoas bloqueadas">
          <LoadingRegion>
            <FormSkeleton fields={1} />
          </LoadingRegion>
        </SettingsSection>
      }
    >
      <BlockedPeople />
    </Suspense>
  );
}

// Pessoas que o usuário bloqueou, com Desbloquear. Só nome e nome de usuário.
async function BlockedPeople() {
  const user = await requireUser("/configuracoes/privacidade");
  const [people, t] = await Promise.all([
    loadBlockedPeople(user),
    getTranslations("bloqueios"),
  ]);
  return (
    <SettingsSection
      title={t("sectionTitle")}
      description={t("sectionDescription")}
    >
      <BlockedList
        people={people.map((p) => ({
          profileId: p.profileId,
          handle: p.handle,
          displayName: p.displayName,
          avatarUrl: p.avatarUrl,
        }))}
        labels={{
          empty: t("empty"),
          unblock: t("unblock"),
          unblockAria: t("unblockAria", { name: "{name}" }),
          unblocked: t("unblocked", { name: "{name}" }),
          failed: t("failed"),
        }}
      />
    </SettingsSection>
  );
}
