import { Suspense } from "react";
import { ActivityDrawerHost } from "@/app/_activity/activity-drawer-host";
import { NoticeHost } from "@/app/_notices/notice-host";
import { WhatsNewHost } from "@/app/_app-version/whats-new-host";
import { MobileNav, SiteHeader } from "@/components/site-header";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      {/* O Voltar fica em cada tela de detalhe ou de texto (BackLink). */}
      <main className="page-container flex flex-col gap-6 py-6 md:py-10">
        <Suspense fallback={null}>
          <NoticeHost />
        </Suspense>
        {children}
      </main>
      <Suspense>
        <MobileNav />
      </Suspense>
      <Suspense fallback={null}>
        <ActivityDrawerHost placement="edge" />
      </Suspense>
      <Suspense fallback={null}>
        <WhatsNewHost />
      </Suspense>
    </>
  );
}
