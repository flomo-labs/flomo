import { getCurrentUser } from "@/app/_auth/session";
import { featureEnabled } from "@/app/_early-access/feature";
import { NoticeBanner } from "@/components/notice-banner";
import { notices } from "@/content/notices";

// Banner de avisos ativos (#762), só para quem está logado, colocado nas telas
// em que o aviso faz sentido. Sem avisos publicados, nem consulta a sessão.
export async function NoticeHost() {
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
    />
  );
}
