import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/page-header";
import { LoadingRegion } from "@/components/loading/loading-region";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { readUnsubscribeToken } from "@/infra/email/unsubscribe-token";

export const metadata: Metadata = {
  title: "Avisos por e-mail · Flomo",
  robots: { index: false },
};

// Descadastro dos avisos por e-mail (#783), aberto pelo link do e-mail, sem
// login. A tela só confirma: abrir o link não descadastra (o POST abaixo é o
// que grava), e a página funciona sem JavaScript.
export default function DescadastrarPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; feito?: string }>;
}) {
  return (
    <AuthShell>
      <Suspense
        fallback={
          <LoadingRegion>
            <Skeleton className="h-control-sm w-2/3" />
          </LoadingRegion>
        }
      >
        <DescadastrarContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function DescadastrarContent({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; feito?: string }>;
}) {
  const { token = "", feito } = await searchParams;
  const secret = process.env.EMAIL_UNSUBSCRIBE_SECRET;
  const valid =
    Boolean(secret) && readUnsubscribeToken(token, secret!) !== null;

  return (
    <>
      {!valid ? (
        <div className="flex flex-col items-start gap-3" role="status">
          <PageHeader title="Link inválido" />
          <p className="text-sm text-muted-foreground">
            Este link não funciona. Se quiser deixar de receber avisos por
            e-mail, escreva para contato@flomo.com.br.
          </p>
          <Button
            variant="outline"
            render={<Link href="/" />}
            nativeButton={false}
          >
            Ir para o Flomo
          </Button>
        </div>
      ) : feito === "1" ? (
        <div className="flex flex-col items-start gap-3" role="status">
          <PageHeader title="Pronto" />
          <Icon name="mail" className="size-7 text-accent-text" />
          <p className="text-sm text-muted-foreground">
            Você não recebe mais avisos do Flomo por e-mail. Os e-mails da sua
            conta, como a redefinição de senha, continuam chegando quando você
            os pede.
          </p>
          <Button
            variant="outline"
            render={<Link href="/" />}
            nativeButton={false}
          >
            Ir para o Flomo
          </Button>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-3">
          <PageHeader title="Deixar de receber avisos?" />
          <p className="text-sm text-muted-foreground">
            Você deixa de receber por e-mail os avisos de novidades do Flomo. Os
            e-mails da sua conta, como a redefinição de senha, continuam
            chegando quando você os pede.
          </p>
          <form
            method="post"
            action={`/api/emails/descadastrar?volta=1&token=${encodeURIComponent(token)}`}
          >
            <Button type="submit">Deixar de receber</Button>
          </form>
        </div>
      )}
    </>
  );
}
