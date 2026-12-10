import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Suspense } from "react";
import { AuthBackdrop } from "../_auth/auth-backdrop";
import { AuthShell } from "@/components/auth/auth-shell";
import { BackLink } from "@/components/back-link";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadingRegion } from "@/components/loading/loading-region";
import { authModeFromParam } from "../_auth/auth-mode";
import { EmailAuthPanel } from "../_auth/email-auth-panel";
import { safeNextPath } from "../_auth/redirect";
import { getCurrentUser } from "../_auth/session";
import { destinationAfterLogin } from "../_profile/queries";
import { textLinkVariants } from "@/components/text-link";

export const metadata: Metadata = { title: "Entrar · Flomo" };

const ERROR_MESSAGES: Record<string, string> = {
  google: "Não foi possível entrar com o Google. Tente de novo.",
};

export default function EntrarPage({ searchParams }: PageProps<"/entrar">) {
  return (
    <Suspense
      fallback={
        <AuthShell>
          <LoadingRegion>
            <Skeleton className="h-control-sm w-2/3" />
          </LoadingRegion>
        </AuthShell>
      }
    >
      <LoginForm searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginForm({
  searchParams,
}: Pick<PageProps<"/entrar">, "searchParams">) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const user = await getCurrentUser();
  if (user) {
    redirect(await destinationAfterLogin(user, next));
  }
  const error =
    typeof params.erro === "string" ? ERROR_MESSAGES[params.erro] : undefined;

  return (
    <AuthShell
      backdrop={
        <Suspense fallback={null}>
          <AuthBackdrop />
        </Suspense>
      }
      footer={
        <p>
          Ao entrar ou criar sua conta, você declara ter 18 anos ou mais e
          concorda com os{" "}
          <Link
            href="/termos"
            className={textLinkVariants({ tone: "neutral" })}
          >
            Termos de uso
          </Link>{" "}
          e com a{" "}
          <Link
            href="/privacidade"
            className={textLinkVariants({ tone: "neutral" })}
          >
            Política de privacidade
          </Link>
          .
        </p>
      }
    >
      {/* `key`: ao voltar à landing e escolher o outro botão, a tela de entrar
          reaproveita o estado da visita anterior; a chave força a aba certa. */}
      <EmailAuthPanel
        key={authModeFromParam(params.modo)}
        next={next}
        googleError={error}
        initialMode={authModeFromParam(params.modo)}
        back={<BackLink />}
      />
    </AuthShell>
  );
}
