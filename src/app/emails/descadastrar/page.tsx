import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Icon } from "@/components/icon";
import { PageHeader } from "@/components/page-header";
import { TextLink } from "@/components/text-link";
import { LoadingRegion } from "@/components/loading/loading-region";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  parseUnsubscribeScope,
  readUnsubscribeToken,
  type UnsubscribeScope,
} from "@/infra/email/unsubscribe-token";

export const metadata: Metadata = {
  title: "E-mails do Flomo · Flomo",
  robots: { index: false },
};

// Texto de cada tipo de descadastro. O link escolhe com `tipo`.
const COPY: Record<
  UnsubscribeScope,
  { title: string; confirm: string; done: string; help: string }
> = {
  avisos: {
    title: "Deixar de receber avisos?",
    confirm:
      "Você deixa de receber por e-mail os avisos de novidades do Flomo. Os e-mails da sua conta, como a redefinição de senha, continuam chegando quando você os pede.",
    done: "Você não recebe mais avisos do Flomo por e-mail. Os e-mails da sua conta, como a redefinição de senha, continuam chegando quando você os pede.",
    help: "deixar de receber avisos por e-mail",
  },
  "pedido-de-seguir": {
    title: "Deixar de receber este e-mail?",
    confirm:
      "Você deixa de receber e-mail quando alguém pedir para seguir o seu perfil. Os pedidos continuam aparecendo no app, e os e-mails sobre a sua conta continuam chegando.",
    done: "Você não recebe mais e-mail de pedido para seguir. Os pedidos continuam aparecendo no app, e os e-mails sobre a sua conta continuam chegando.",
    help: "deixar de receber e-mail de pedido para seguir",
  },
};

type SearchParams = Promise<{ token?: string; feito?: string; tipo?: string }>;

// Descadastro dos e-mails (#783, #828), aberto pelo link do e-mail, sem
// login. A tela só confirma: abrir o link não descadastra (o POST abaixo é o
// que grava), e a página funciona sem JavaScript.
export default function DescadastrarPage({
  searchParams,
}: {
  searchParams: SearchParams;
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
  searchParams: SearchParams;
}) {
  const { token = "", feito, tipo } = await searchParams;
  const scope = parseUnsubscribeScope(tipo);
  const copy = COPY[scope];
  const secret = process.env.EMAIL_UNSUBSCRIBE_SECRET;
  const valid =
    Boolean(secret) && readUnsubscribeToken(token, secret!, scope) !== null;

  return (
    <>
      {!valid ? (
        <div className="flex flex-col items-start gap-3" role="status">
          <PageHeader title="Link inválido" />
          <p className="text-sm text-muted-foreground">
            Este link não funciona. Se quiser {copy.help}, escreva para
            contato@flomo.com.br.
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
          <p className="text-sm text-muted-foreground">{copy.done}</p>
          <p className="text-sm text-muted-foreground">
            Para voltar a receber, abra{" "}
            <TextLink href="/configuracoes/notificacoes">
              Configurações &gt; Notificações
            </TextLink>
            .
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
          <PageHeader title={copy.title} />
          <p className="text-sm text-muted-foreground">{copy.confirm}</p>
          <form
            method="post"
            action={`/api/emails/descadastrar?volta=1&tipo=${scope}&token=${encodeURIComponent(token)}`}
          >
            <Button type="submit">Deixar de receber</Button>
          </form>
        </div>
      )}
    </>
  );
}
