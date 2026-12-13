"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AdminNav } from "@/components/admin/admin-nav";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { cn } from "@/lib/utils";

// Moldura da administração, no mesmo molde de `SettingsShell`: no desktop,
// menu | conteúdo, e /admin abre direto na primeira seção; no celular, /admin
// mostra só a lista de seções e cada seção é uma tela, com Voltar para a lista.
export function AdminShellFrame({
  sections,
  children,
}: {
  sections: { href: string; label: string }[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isIndex = pathname === "/admin";
  const firstHref = sections[0]?.href;

  useEffect(() => {
    if (
      isIndex &&
      firstHref &&
      window.matchMedia("(min-width: 768px)").matches
    ) {
      router.replace(firstHref);
    }
  }, [isIndex, firstHref, router]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8">
      <PageHeader
        back={
          <>
            <div className={cn(!isIndex && "max-md:hidden")}>
              <BackLink fallbackHref="/" />
            </div>
            {isIndex ? null : (
              <div className="md:hidden">
                <BackLink fallbackHref="/admin" />
              </div>
            )}
          </>
        }
        title="Administração"
      />
      <div className="flex flex-col gap-8 md:grid md:grid-cols-[14rem_minmax(0,1fr)] md:items-start">
        <AdminNav
          sections={sections}
          className={cn(!isIndex && "max-md:hidden")}
        />
        <div
          className={cn(
            "flex min-w-0 max-w-4xl flex-col gap-8",
            isIndex && "max-md:hidden",
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
