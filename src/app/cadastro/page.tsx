import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthBackdrop } from "../_auth/auth-backdrop";
import { AuthShell } from "@/components/auth/auth-shell";
import { PageHeader } from "@/components/page-header";
import { FormSkeleton } from "@/components/loading/form-skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { isProvisionalHandle } from "@/contracts/profile";
import { safeNextPath } from "../_auth/redirect";
import { requireUser } from "../_auth/session";
import { BirthDateForm } from "../_privacy/birth-date-form";
import { loadActivityPrivacy } from "../_privacy/queries";
import { today } from "../_privacy/today";
import { getTranslations } from "next-intl/server";
import { chooseHandle, completeSetup } from "../_profile/actions";
import { DisplayNameField } from "../_profile/display-name-field";
import { handleFormLabels } from "../_profile/form-labels";
import { HandleForm } from "../_profile/handle-form";
import { getOwnProfile } from "../_profile/queries";

export const metadata: Metadata = {
  title: "Escolha seu nome de usuário · Flomo",
};

// Primeiro acesso: troca o handle provisório pelo definitivo.
export default function CadastroPage({ searchParams }: PageProps<"/cadastro">) {
  return (
    <AuthShell
      backdrop={
        <Suspense fallback={null}>
          <AuthBackdrop />
        </Suspense>
      }
    >
      <div className="flex flex-col gap-4">
        <Suspense
          fallback={
            <LoadingRegion>
              <FormSkeleton />
            </LoadingRegion>
          }
        >
          <ChooseHandle searchParams={searchParams} />
        </Suspense>
      </div>
    </AuthShell>
  );
}

async function ChooseHandle({
  searchParams,
}: Pick<PageProps<"/cadastro">, "searchParams">) {
  const next = safeNextPath((await searchParams).next);
  const user = await requireUser(`/cadastro?next=${encodeURIComponent(next)}`);
  const profile = await getOwnProfile(user);
  if (profile && !isProvisionalHandle(profile.handle)) {
    // Segundo passo: a data de nascimento, obrigatória (ECA Digital).
    const privacy = await loadActivityPrivacy(user);
    if (privacy.birthDate !== null) redirect(next);
    const [t, tp] = await Promise.all([
      getTranslations("dataNascimento"),
      getTranslations("ProfileEdit"),
    ]);
    return (
      <div className="flex flex-col gap-6">
        <PageHeader
          title={t("onboardingTitle")}
          description={
            <span className="text-sm">{t("onboardingDescription")}</span>
          }
        />
        <BirthDateForm
          defaultValue={null}
          today={today()}
          action={completeSetup}
          next={next}
          showLabel
          hint={t("onboardingHint")}
          before={
            <DisplayNameField
              defaultValue={profile.displayName ?? ""}
              label={tp("displayName")}
              hint={tp("displayNameHint")}
            />
          }
          labels={{
            label: t("label"),
            calendar: t("calendar"),
            submit: t("continue"),
            saving: t("saving"),
            saved: t("saved"),
            errorFuture: t("errorFuture"),
            errorInvalid: t("errorInvalid"),
          }}
        />
      </div>
    );
  }
  return (
    <>
      <PageHeader
        title="Escolha seu nome de usuário"
        description={
          <span className="text-sm">
            É como as pessoas vão encontrar você no Flomo. Dá para trocar
            depois.
          </span>
        }
      />
      <HandleForm
        action={chooseHandle}
        next={next}
        labels={await handleFormLabels("continue")}
      />
    </>
  );
}
