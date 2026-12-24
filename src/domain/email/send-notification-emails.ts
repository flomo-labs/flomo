import type {
  EmailSender,
  NotificationEmailRecipient,
  NotificationEmailRepository,
  OutgoingEmail,
} from "./ports";

export type SendNotificationEmailsInput = {
  // Quantos e-mails, no máximo, nesta execução.
  limit: number;
  build(recipient: NotificationEmailRecipient): OutgoingEmail;
  // Pausa entre envios, para respeitar o limite do provedor.
  pauseMs?: number;
};

export type SendNotificationEmailsResult = { sent: number; failed: number };

const wait = (ms: number) =>
  ms > 0 ? new Promise<void>((resolve) => setTimeout(resolve, ms)) : undefined;

// Envia os e-mails pendentes das notificações essenciais (#828). Como no aviso
// único, a falha de um desfaz só a reserva dele, que volta numa próxima
// execução enquanto o evento estiver na janela do banco.
export async function sendNotificationEmails(
  deps: { repository: NotificationEmailRepository; sender: EmailSender },
  input: SendNotificationEmailsInput,
): Promise<SendNotificationEmailsResult> {
  const { repository, sender } = deps;
  const { limit, build, pauseMs = 0 } = input;
  const batch = await repository.claim(limit);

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
        "Falha ao enviar o e-mail de notificação %s:",
        recipient.type,
        error instanceof Error ? error.message : error,
      );
      // Nem a falha ao desfazer interrompe o lote: os demais já estão
      // reservados e, sem envio, ficariam marcados como enviados.
      try {
        await repository.release(recipient);
      } catch (releaseError) {
        console.error(
          "Falha ao desfazer a reserva do e-mail %s:",
          recipient.type,
          releaseError instanceof Error ? releaseError.message : releaseError,
        );
      }
    }
  }
  return { sent, failed };
}
