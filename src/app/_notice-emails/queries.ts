import "server-only";
import { noticeEmails } from "@/content/notice-emails";
import { notices } from "@/content/notices";
import type { FeatureState } from "@/contracts/early-access";
import { planNoticeEmail } from "@/infra/email/notice-emails";
import { countPendingNotice } from "./delivery";

export type NoticeEmailItem = {
  id: string;
  title: string;
  // Funcionalidade anunciada, se houver.
  feature?: string;
  // Quantas contas ainda podem receber.
  pending: number;
  // Falso enquanto a funcionalidade anunciada não vale para todos.
  released: boolean;
};

// Avisos com e-mail ainda por enviar, o mais novo primeiro, para a tela do
// admin. Enviado a todos, o aviso sai da lista. A
// página já conferiu o cargo e entrega o estado das funcionalidades.
export async function loadNoticeEmails(
  features: readonly { key: string; state: FeatureState }[],
): Promise<NoticeEmailItem[]> {
  // Contar não monta e-mail: o segredo de descadastro não entra aqui.
  const items = notices
    .filter((n) => noticeEmails[n.id])
    .reverse()
    .map(async (notice) => ({
      id: notice.id,
      title: notice.title,
      feature: notice.feature,
      pending: await countPendingNotice(
        planNoticeEmail(notice.id, { unsubscribeSecret: "" })!,
      ),
      released:
        !notice.feature ||
        features.some((f) => f.key === notice.feature && f.state === "all"),
    }));
  return (await Promise.all(items)).filter((item) => item.pending > 0);
}
