import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AdminShellFrame } from "@/components/admin/admin-shell-frame";
import { loadStaffSections } from "@/app/_early-access/admin";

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
  const sections = await loadStaffSections();
  if (sections.length === 0) notFound();
  return (
    <AdminShellFrame
      sections={sections.map(({ href, label }) => ({ href, label }))}
    >
      {children}
    </AdminShellFrame>
  );
}
