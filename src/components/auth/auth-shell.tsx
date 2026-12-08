import Link from "next/link";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/logo";

// Moldura das telas de conta (entrar, criar conta, senha, nome de usuário):
// a marca no topo, o conteúdo num `Card` e um rodapé opcional abaixo (avisos
// legais). Dá às telas o mesmo ar das demais, em vez de campos soltos no
// fundo. A coluna é `max-w-md` (`max-w-xl` em `md+`) e fica centralizada na vertical.
export function AuthShell({
  children,
  footer,
  backdrop,
}: {
  children: ReactNode;
  footer?: ReactNode;
  // Fundo decorativo atrás do conteúdo (mosaico de pôsteres, em `Suspense`).
  backdrop?: ReactNode;
}) {
  return (
    // O invólucro leva a altura da tela (`min-h-dvh`, como a landing) e é a
    // referência do fundo (`absolute`): nada no `body` muda, então o resto do
    // site não é afetado. Com `viewport-fit=cover`, `dvh` cobre a tela inteira
    // no iPhone, inclusive sob a barra de endereço flutuante (#684).
    <div className="relative flex min-h-dvh flex-1 flex-col">
      {backdrop}
      <main
        data-auth
        className="relative z-10 mx-auto flex w-full max-w-md flex-1 md:max-w-xl flex-col justify-center gap-5 p-4 sm:p-6"
      >
        <Link
          href="/"
          aria-label="Flomo, página inicial"
          className="self-center rounded-full focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <Logo className="text-2xl" />
        </Link>
        <Card padding="lg" className="p-5 md:p-8">
          {children}
        </Card>
        {footer ? (
          <div className="px-2 text-center text-xs text-muted-foreground">
            {footer}
          </div>
        ) : null}
      </main>
    </div>
  );
}
