import { noticeEmails } from "@/content/notice-emails";
import { notices } from "@/content/notices";
import type {
  NoticeAudience,
  NoticeRecipient,
  OutgoingEmail,
} from "@/domain/email/ports";
import {
  EMAIL_SITE,
  renderEmailHtml,
  renderEmailText,
  type EmailContent,
} from "./render";
import { createUnsubscribeToken } from "./unsubscribe-token";

export type NoticeEmailPlan = {
  audience: NoticeAudience;
  build(recipient: NoticeRecipient): OutgoingEmail;
};

// Endereço público do site para os links do e-mail (o mesmo do app).
export function siteUrl(env: Record<string, string | undefined>): string {
  return (env.NEXT_PUBLIC_SITE_URL || EMAIL_SITE).replace(/\/+$/, "");
}

export function unsubscribePageUrl(
  userId: string,
  secret: string,
  env: Record<string, string | undefined> = process.env,
): string {
  const token = createUnsubscribeToken(userId, secret);
  return `${siteUrl(env)}/emails/descadastrar?token=${encodeURIComponent(token)}`;
}

// Monta o plano de envio de um aviso: quem entra e o e-mail de cada pessoa.
// Devolve nulo se o aviso não existe ou não tem e-mail definido.
export function planNoticeEmail(
  noticeId: string,
  options: {
    unsubscribeSecret: string;
    onlyUserId?: string;
    env?: Record<string, string | undefined>;
  },
): NoticeEmailPlan | null {
  const notice = notices.find((n) => n.id === noticeId);
  const email = noticeEmails[noticeId];
  if (!notice || !email) return null;
  const env = options.env ?? process.env;
  const site = siteUrl(env);

  return {
    audience: {
      noticeId,
      registeredBefore: new Date(email.registeredBefore),
      onlyUserId: options.onlyUserId,
    },
    build(recipient) {
      const unsubscribeUrl = unsubscribePageUrl(
        recipient.userId,
        options.unsubscribeSecret,
        env,
      );
      const content: EmailContent = {
        subject: email.subject,
        preheader: email.preheader,
        title: email.title,
        paragraphs: email.paragraphs,
        button: { label: email.buttonLabel, url: `${site}${notice.href}` },
        reason:
          "Você recebeu este e-mail porque tem uma conta no Flomo. Este aviso é enviado uma única vez.",
        unsubscribe: {
          url: unsubscribeUrl,
          label: "Não quero receber avisos por e-mail",
        },
      };
      return {
        to: recipient.email,
        subject: content.subject,
        html: renderEmailHtml(content),
        text: renderEmailText(content),
        // Descadastro com um clique (RFC 8058) e pelo link do próprio e-mail.
        headers: {
          "List-Unsubscribe": `<${site}/api/emails/descadastrar?token=${encodeURIComponent(
            createUnsubscribeToken(recipient.userId, options.unsubscribeSecret),
          )}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
        idempotencyKey: `aviso/${noticeId}/${recipient.userId}`,
      };
    },
  };
}
