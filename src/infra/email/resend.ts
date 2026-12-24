import type { EmailSender, OutgoingEmail } from "@/domain/email/ports";

const ENDPOINT = "https://api.resend.com/emails";

// Remetente e resposta dos e-mails do app. O domínio `flomo.com.br` já está
// verificado na Resend (docs/deploy.md, H.1). Respostas vão para o contato.
export const DEFAULT_FROM = "Flomo <no-reply@flomo.com.br>";
export const REPLY_TO = "contato@flomo.com.br";

type Options = {
  apiKey: string;
  from?: string;
  fetchImpl?: typeof fetch;
};

// Envio pela API HTTP da Resend (sem dependência nova). O corpo só leva o que
// o e-mail precisa. Nenhum endereço aparece na mensagem de erro, que vai para
// o log e o Sentry.
export function createResendSender({
  apiKey,
  from = DEFAULT_FROM,
  fetchImpl = fetch,
}: Options): EmailSender {
  return {
    async send(email: OutgoingEmail) {
      const response = await fetchImpl(ENDPOINT, {
        method: "POST",
        headers: {
          authorization: `Bearer ${apiKey}`,
          "content-type": "application/json",
          ...(email.idempotencyKey
            ? { "idempotency-key": email.idempotencyKey }
            : {}),
        },
        body: JSON.stringify({
          from,
          to: [email.to],
          reply_to: REPLY_TO,
          subject: email.subject,
          html: email.html,
          text: email.text,
          headers: email.headers,
        }),
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) {
        throw new Error(`A Resend recusou o envio (HTTP ${response.status}).`);
      }
    },
  };
}

// Sem chave configurada o envio fica desligado (nunca finge que enviou).
export function createEmailSenderFromEnv(
  env: Record<string, string | undefined> = process.env,
): EmailSender {
  const apiKey = env.RESEND_API_KEY;
  if (!apiKey)
    throw new Error("RESEND_API_KEY precisa estar definida no servidor.");
  return createResendSender({ apiKey, from: env.EMAIL_FROM || DEFAULT_FROM });
}
