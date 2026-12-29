import "server-only";
import { sendNoticeEmails } from "@/domain/email/send-notice-emails";
import { getDb } from "@/infra/db/client";
import { createEmailNoticeRepository } from "@/infra/db/email-notice-repository";
import type { NoticeEmailPlan } from "@/infra/email/notice-emails";
import { createEmailSenderFromEnv } from "@/infra/email/resend";

// Envio de um aviso por e-mail, comum à rota com segredo e ao botão do admin.
// Quem chama já conferiu quem está pedindo.

// Pessoas por chamada, por causa do limite da Resend e do tempo da função.
export const MAX_PER_CALL = 50;
const PAUSE_MS = 600;

export function countPendingNotice(plan: NoticeEmailPlan) {
  return createEmailNoticeRepository(getDb()).countPending(plan.audience);
}

export function deliverNotice(plan: NoticeEmailPlan, limit = MAX_PER_CALL) {
  return sendNoticeEmails(
    {
      repository: createEmailNoticeRepository(getDb()),
      sender: createEmailSenderFromEnv(),
    },
    { audience: plan.audience, limit, build: plan.build, pauseMs: PAUSE_MS },
  );
}
