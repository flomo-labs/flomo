import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AdminNav } from "@/components/admin/admin-nav";
import { sectionsForRoles } from "@/domain/admin/sections";
import { loadRoles } from "@/app/_early-access/admin";

// Área de administração: sem cache, fora dos buscadores e só para quem tem
// cargo. Quem não tem vê a tela de "não encontrado" (o status HTTP pode ser 200, porque a checagem roda durante o streaming; nenhum dado de administração é enviado).
// Cada página e cada ação conferem o cargo de novo (o layout sozinho não
// protege Server Actions).
export const metadata: Metadata = {
  title: "Administração · Flomo",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={null}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  const sections = sectionsForRoles(await loadRoles());
  if (sections.length === 0) notFound();
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 md:flex-row md:gap-8">
      <AdminNav
        sections={sections.map(({ href, label }) => ({ href, label }))}
        className="md:w-56 md:shrink-0"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-6">{children}</div>
    </div>
  );
}
