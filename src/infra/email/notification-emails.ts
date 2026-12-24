import { notificationEmails } from "@/content/notification-emails";
import type {
  NotificationEmailRecipient,
  OutgoingEmail,
} from "@/domain/email/ports";
import { siteUrl } from "./notice-emails";
import { renderEmailHtml, renderEmailText, type EmailContent } from "./render";
import { createUnsubscribeToken } from "./unsubscribe-token";

// Monta o e-mail de uma notificação essencial (#828). Só o pedido de seguir é
// desligável e leva o link de descadastro. Os de moderação são aviso de conta.
export function buildNotificationEmail(
  recipient: NotificationEmailRecipient,
  options: {
    unsubscribeSecret: string;
    env?: Record<string, string | undefined>;
  },
): OutgoingEmail {
  const { userId, type, sourceId } = recipient;
  const text = notificationEmails[type];
  const site = siteUrl(options.env ?? process.env);
  const optional = type === "follow_request";
  const query = optional
    ? `tipo=pedido-de-seguir&token=${encodeURIComponent(
        createUnsubscribeToken(
          userId,
          options.unsubscribeSecret,
          "pedido-de-seguir",
        ),
      )}`
    : null;

  const content: EmailContent = {
    subject: text.subject,
    preheader: text.preheader,
    title: text.title,
    paragraphs: text.paragraphs,
    button: { label: text.buttonLabel, url: `${site}${text.href}` },
    reason: optional
      ? "Você recebeu este e-mail porque há um pedido para seguir o seu perfil no Flomo."
      : "Você recebeu este e-mail porque ele trata da sua conta no Flomo. Os e-mails da moderação não se desligam.",
    unsubscribe: query
      ? {
          url: `${site}/emails/descadastrar?${query}`,
          label: "Não quero receber e-mail de pedido para seguir",
        }
      : undefined,
  };
  return {
    to: recipient.email,
    subject: content.subject,
    html: renderEmailHtml(content),
    text: renderEmailText(content),
    headers: query
      ? {
          "List-Unsubscribe": `<${site}/api/emails/descadastrar?${query}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        }
      : undefined,
    idempotencyKey: `notificacao/${type}/${sourceId}/${userId}`,
  };
}
