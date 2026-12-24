import * as Sentry from "@sentry/nextjs";
import { after } from "next/server";
import { sendNotificationEmails } from "@/domain/email/send-notification-emails";
import { getDb } from "@/infra/db/client";
import { createNotificationEmailRepository } from "@/infra/db/notification-email-repository";
import { buildNotificationEmail } from "@/infra/email/notification-emails";
import { createEmailSenderFromEnv } from "@/infra/email/resend";

// Por execução. A sobra sai na próxima ação ou na rotina diária. O lote precisa
// caber no tempo da função mesmo com o provedor lento: uma reserva interrompida
// no meio não é desfeita.
const BATCH = 10;
const PAUSE_MS = 600;

// Envia os e-mails pendentes das notificações essenciais (#828). Sem as
// variáveis de envio (local e previews) não reserva nem envia nada.
export async function dispatchNotificationEmails(limit = BATCH) {
  const unsubscribeSecret = process.env.EMAIL_UNSUBSCRIBE_SECRET;
  if (!process.env.RESEND_API_KEY || !unsubscribeSecret) {
    return { sent: 0, failed: 0 };
  }
  return sendNotificationEmails(
    {
      repository: createNotificationEmailRepository(getDb()),
      sender: createEmailSenderFromEnv(),
    },
    {
      limit,
      pauseMs: PAUSE_MS,
      build: (recipient) =>
        buildNotificationEmail(recipient, { unsubscribeSecret }),
    },
  );
}

// Chamada pelas ações que geram um evento com e-mail: o envio roda depois da
// resposta, e uma falha nele nunca derruba a ação.
export function scheduleNotificationEmails() {
  after(async () => {
    try {
      await dispatchNotificationEmails();
    } catch (error) {
      console.error("Falha no envio dos e-mails de notificação:", error);
      Sentry.captureException(error);
    }
  });
}
