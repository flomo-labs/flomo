import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthBackdrop } from "../_auth/auth-backdrop";
import { AuthShell } from "@/components/auth/auth-shell";
import { Icon } from "@/components/icon";
import { LoadingRegion } from "@/components/loading/loading-region";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  isRecentSignIn,
  RESET_PASSWORD_MAX_AGE_MS,
} from "@/domain/account/recent-sign-in";
import { signedInAt } from "@/infra/auth/supabase";
import { getCurrentUser } from "../_auth/session";
import { ResetPasswordForm } from "../_auth/reset-password-form";
import { ConfirmRecoveryForm } from "../_auth/confirm-recovery-form";

export const metadata: Metadata = { title: "Redefinir senha · Flomo" };

type SearchParams = Promise<{ token_hash?: string | string[] }>;

export default function RedefinirSenhaPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <AuthShell
      backdrop={
        <Suspense fallback={null}>
          <AuthBackdrop />
        </Suspense>
      }
    >
      <Suspense
        fallback={
          <LoadingRegion>
            <Skeleton className="h-control-sm w-2/3" />
          </LoadingRegion>
        }
      >
        <ResetPasswordContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

// Com o token do e-mail no endereço, pede a confirmação antes de entrar.
// Sem ele e sem sessão (ou com uma entrada de mais de 10 minutos, ver
// RESET_PASSWORD_MAX_AGE_MS), o link do e-mail venceu ou já foi usado: a tela explica e
// deixa pedir outro.
async function ResetPasswordContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { token_hash: tokenHash } = await searchParams;
  const user = await getCurrentUser();
  const claimed = user?.claims.email;
  const email = typeof claimed === "string" ? claimed : undefined;
  if (typeof tokenHash === "string" && tokenHash) {
    return <ConfirmRecoveryForm tokenHash={tokenHash} currentEmail={email} />;
  }
  if (
    user &&
    isRecentSignIn(
      signedInAt(user.claims),
      new Date(),
      RESET_PASSWORD_MAX_AGE_MS,
    )
  ) {
    return <ResetPasswordForm email={email} />;
  }

  return (
    <div className="flex flex-col items-start gap-3" role="status">
      <Icon name="mail" className="size-8 text-accent-text" />
      <h1 className="text-page-title">Link vencido ou já usado</h1>
      <p className="text-sm text-muted-foreground">
        Peça um link novo para criar a senha.
      </p>
      <Button render={<Link href="/esqueci-senha" />} nativeButton={false}>
        Pedir outro link
      </Button>
    </div>
  );
}
