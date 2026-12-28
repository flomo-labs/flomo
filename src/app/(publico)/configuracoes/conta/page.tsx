import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsSection } from "@/components/settings-section";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { isProvisionalHandle } from "@/contracts/profile";
import { WhatsNewSection } from "@/app/_app-version/whats-new-section";
import { ClearHistoryDialog } from "@/app/_account/clear-history-dialog";
import { DeleteAccountDialog } from "@/app/_account/delete-account-dialog";
import { ExportDataButton } from "@/app/_account/export-data-button";
import { SignInMethods } from "@/app/_account/sign-in-methods";
import { getRequestAuth, requireUser } from "@/app/_auth/session";
import { BirthDateForm } from "@/app/_privacy/birth-date-form";
import { loadActivityPrivacy } from "@/app/_privacy/queries";
import { today } from "@/app/_privacy/today";
import { getTranslations } from "next-intl/server";
import { getOwnProfile } from "@/app/_profile/queries";

export const metadata: Metadata = { title: "Conta · Configurações · Flomo" };

export default function ContaPage({
  searchParams,
}: PageProps<"/configuracoes/conta">) {
  return (
    <>
      <SettingsSection
        title="Formas de entrar"
        description="Como você acessa o Flomo."
      >
        <Suspense
          fallback={
            <LoadingRegion>
              <FormSkeleton fields={2} />
            </LoadingRegion>
          }
        >
          <SignInMethodsSection searchParams={searchParams} />
        </Suspense>
      </SettingsSection>
      <Suspense fallback={null}>
        <BirthDateSection />
      </Suspense>
      <WhatsNewSection />
      <SettingsSection
        title="Seus dados"
        description="Baixe um arquivo .zip com sua biblioteca, o que você assistiu, notas, comentários e os demais dados da conta."
      >
        <ExportDataButton />
      </SettingsSection>
      <SettingsSection
        title="Apagar histórico"
        description="Limpa biblioteca, assistido, notas, reações e importações. Sua conta, seguidores e perfil ficam. Não tem volta."
        destructive
        className="items-start"
      >
        <Suspense fallback={null}>
          <ClearHistory searchParams={searchParams} />
        </Suspense>
      </SettingsSection>
      <SettingsSection
        title="Conta"
        description="Apaga seu perfil, biblioteca, notas, histórico e comentários. Não tem volta."
        destructive
        className="items-start"
      >
        <Suspense fallback={null}>
          <DeleteAccount searchParams={searchParams} />
        </Suspense>
      </SettingsSection>
    </>
  );
}

// Data de nascimento: vale para todos (ajusta as configurações iniciais de
// privacidade, #760); só o dono vê.
async function BirthDateSection() {
  const user = await requireUser("/configuracoes/conta");
  const [view, t] = await Promise.all([
    loadActivityPrivacy(user),
    getTranslations("dataNascimento"),
  ]);
  return (
    <SettingsSection
      title={t("sectionTitle")}
      description={t("sectionDescription")}
    >
      <BirthDateForm
        defaultValue={view.birthDate}
        today={today()}
        labels={{
          label: t("label"),
          calendar: t("calendar"),
          submit: t("submit"),
          saving: t("saving"),
          saved: t("saved"),
          errorFuture: t("errorFuture"),
          errorInvalid: t("errorInvalid"),
        }}
      />
    </SettingsSection>
  );
}

// Formas de entrar lidas do provedor, nunca do cache.
async function SignInMethodsSection({
  searchParams,
}: {
  searchParams: PageProps<"/configuracoes/conta">["searchParams"];
}) {
  await requireUser("/configuracoes/conta");
  const auth = await getRequestAuth();
  const [methods, { erro }] = await Promise.all([
    auth.signInMethods().list(),
    searchParams,
  ]);
  return <SignInMethods methods={methods} linkError={erro === "vinculo"} />;
}

// Digitar o @handle confirma a exclusão; sem handle definido, "excluir".
async function DeleteAccount({
  searchParams,
}: {
  searchParams: PageProps<"/configuracoes/conta">["searchParams"];
}) {
  const user = await requireUser("/configuracoes/conta");
  const profile = await getOwnProfile(user);
  const confirmWord =
    profile && !isProvisionalHandle(profile.handle)
      ? profile.handle
      : "excluir";
  const auth = await getRequestAuth();
  const [methods, { excluir }] = await Promise.all([
    auth.signInMethods().list(),
    searchParams,
  ]);
  return (
    <DeleteAccountDialog
      methods={methods}
      confirmWord={confirmWord}
      defaultOpen={excluir === "1"}
      returnPath="/configuracoes/conta?excluir=1"
    />
  );
}

// Mesma nova entrada da exclusão; `?apagar=1` volta já com o diálogo aberto.
async function ClearHistory({
  searchParams,
}: {
  searchParams: PageProps<"/configuracoes/conta">["searchParams"];
}) {
  await requireUser("/configuracoes/conta");
  const auth = await getRequestAuth();
  const [methods, { apagar }] = await Promise.all([
    auth.signInMethods().list(),
    searchParams,
  ]);
  return (
    <ClearHistoryDialog
      methods={methods}
      defaultOpen={apagar === "1"}
      returnPath="/configuracoes/conta?apagar=1"
    />
  );
}
