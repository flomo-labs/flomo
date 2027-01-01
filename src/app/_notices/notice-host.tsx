import { getCurrentUser } from "@/app/_auth/session";
import { featureEnabled } from "@/app/_early-access/feature";
import { NoticeBanner } from "@/components/notice-banner";
import { notices } from "@/content/notices";

// Colocado no layout: o banner de avisos ativos (#762) só para quem está
// logado. Sem avisos publicados, nem consulta a sessão.
export async function NoticeHost({
  slot = "layout-notice",
}: {
  slot?: "layout-notice" | "inline-notice";
}) {
  if (notices.length === 0) return null;
  const user = await getCurrentUser();
  if (!user) return null;
  const released = await Promise.all(
    notices.map((n) => (n.feature ? featureEnabled(n.feature) : true)),
  );
  return (
    <NoticeBanner
      notices={notices.filter((_, i) => released[i])}
      dismissLabel="Dispensar aviso"
      slot={slot}
      // A tela que traz o aviso no meio do conteúdo esconde o do topo.
      className={
        slot === "layout-notice"
          ? "[body:has([data-slot=inline-notice])_&]:hidden"
          : undefined
      }
    />
  );
}
