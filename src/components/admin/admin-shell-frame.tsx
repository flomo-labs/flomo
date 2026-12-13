"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AdminNav } from "@/components/admin/admin-nav";
import { BackLink } from "@/components/back-link";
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
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 md:flex-row md:gap-8">
      <AdminNav
        sections={sections}
        className={cn("md:w-56 md:shrink-0", !isIndex && "max-md:hidden")}
      />
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col gap-6",
          isIndex && "max-md:hidden",
        )}
      >
        <div className="md:hidden">
          <BackLink fallbackHref="/admin" />
        </div>
        {children}
      </div>
    </div>
  );
}
