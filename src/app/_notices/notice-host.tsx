import { getCurrentUser } from "@/app/_auth/session";
import { NoticeBanner } from "@/components/notice-banner";
import { notices } from "@/content/notices";

// Colocado no layout: o banner de avisos ativos (#762) só para quem está
// logado. Sem avisos publicados, nem consulta a sessão.
export async function NoticeHost() {
  if (notices.length === 0) return null;
  const user = await getCurrentUser();
  if (!user) return null;
  return <NoticeBanner notices={notices} dismissLabel="Dispensar aviso" />;
}
