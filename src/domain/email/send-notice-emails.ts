import type {
  EmailSender,
  NoticeAudience,
  NoticeEmailRepository,
  NoticeRecipient,
  OutgoingEmail,
} from "./ports";

export type SendNoticeEmailsInput = {
  audience: NoticeAudience;
  // Quantas pessoas, no máximo, nesta execução.
  limit: number;
  // Monta o e-mail de uma pessoa (assunto, texto e link de descadastro).
  build(recipient: NoticeRecipient): OutgoingEmail;
  // Pausa entre envios, para respeitar o limite do provedor.
  pauseMs?: number;
};

export type SendNoticeEmailsResult = {
  sent: number;
  failed: number;
  // Quantas ainda faltam depois desta execução (inclui as que falharam).
  remaining: number;
};

const wait = (ms: number) =>
  ms > 0 ? new Promise<void>((resolve) => setTimeout(resolve, ms)) : undefined;

// Envia o aviso único a quem já tem conta. Reserva o lote antes de enviar (o
// registro é o que impede o reenvio) e, se o envio de alguém falha, desfaz só
// a reserva dessa pessoa: ela entra de novo numa próxima execução. Uma falha
// não interrompe as demais. Repetir a chamada continua de onde parou.
export async function sendNoticeEmails(
  deps: { repository: NoticeEmailRepository; sender: EmailSender },
  input: SendNoticeEmailsInput,
): Promise<SendNoticeEmailsResult> {
  const { repository, sender } = deps;
  const { audience, limit, build, pauseMs = 0 } = input;
  const batch = await repository.claim(audience, limit);

  let sent = 0;
  let failed = 0;
  for (const [index, recipient] of batch.entries()) {
    if (index > 0) await wait(pauseMs);
    try {
      await sender.send(build(recipient));
      sent += 1;
    } catch (error) {
      failed += 1;
      console.error(
        "Falha ao enviar o aviso %s:",
        audience.noticeId,
        error instanceof Error ? error.message : error,
      );
      await repository.release(audience.noticeId, recipient.userId);
    }
  }

  const remaining = await repository.countPending(audience);
  return { sent, failed, remaining };
}
