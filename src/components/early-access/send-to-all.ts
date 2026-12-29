import { sendNoticeEmailBatch } from "@/app/_notice-emails/actions";
import { ok } from "@/domain/result";
import { fill, type AdminLabels } from "./labels";

// Envia lote a lote até não faltar ninguém. Para no primeiro lote com falha ou
// sem envio, para não insistir num provedor que está recusando.
export async function sendToAll(noticeId: string) {
  let sent = 0;
  for (;;) {
    const result = await sendNoticeEmailBatch({ noticeId });
    if (!result.ok) return result;
    sent += result.value.sent;
    const { failed, remaining } = result.value;
    if (remaining === 0 || failed > 0 || result.value.sent === 0) {
      return ok({ sent, remaining });
    }
  }
}

// Texto do resultado do envio e se ficou gente sem receber.
export function sentMessage(
  { sent, remaining }: { sent: number; remaining: number },
  labels: AdminLabels,
) {
  return remaining === 0
    ? { complete: true, text: fill(labels.noticeSent, { sent }) }
    : {
        complete: false,
        text: fill(labels.noticeStopped, { sent, remaining }),
      };
}
