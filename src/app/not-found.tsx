import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { MobileNav, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Página não encontrada · Flomo" };

// 404 de qualquer endereço que não existe (#543). Sem isto, o Next mostrava a
// página padrão dele: em inglês e branca, mesmo no tema escuro. Leva o mesmo
// cabeçalho das telas do app.
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="page-container flex flex-col items-start gap-6 py-6 md:py-10">
        <PageHeader
          title="Página não encontrada"
          description="Esse endereço não existe ou mudou de lugar."
        />
        <Button render={<Link href="/" />} nativeButton={false}>
          Ir para o início
        </Button>
      </main>
      <Suspense>
        <MobileNav />
      </Suspense>
    </>
  );
}
