import * as Sentry from "@sentry/nextjs";
import { type NextRequest, NextResponse } from "next/server";
import { getDb } from "@/infra/db/client";
import { createEmailNoticeRepository } from "@/infra/db/email-notice-repository";
import { createNotificationEmailRepository } from "@/infra/db/notification-email-repository";
import {
  parseUnsubscribeScope,
  readUnsubscribeToken,
  type UnsubscribeScope,
} from "@/infra/email/unsubscribe-token";

// Descadastro dos avisos (#783) e do e-mail de pedido de seguir (#828, com
// `tipo=pedido-de-seguir`). Sem sessão: a identidade vem do
// token assinado do link do e-mail (o proxy não passa por aqui).
//
// - GET nunca descadastra (leitores de e-mail e antivírus abrem links sozinhos):
//   só leva à tela de confirmação.
// - POST descadastra. É o que o botão da tela faz (`volta=1`, responde com
//   redirecionamento) e o que o cabeçalho List-Unsubscribe-Post (RFC 8058)
//   pede de quem aperta "cancelar inscrição" no app de e-mail (responde JSON).
const NO_STORE = { "cache-control": "private, no-store" };

function scopeOf(request: NextRequest): UnsubscribeScope {
  return parseUnsubscribeScope(request.nextUrl.searchParams.get("tipo"));
}

function pageUrl(request: NextRequest, token: string, done: boolean): URL {
  const url = new URL("/emails/descadastrar", request.nextUrl.origin);
  const scope = scopeOf(request);
  if (scope !== "avisos") url.searchParams.set("tipo", scope);
  url.searchParams.set("token", token);
  if (done) url.searchParams.set("feito", "1");
  return url;
}

export function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  return NextResponse.redirect(pageUrl(request, token, false), {
    status: 303,
    headers: NO_STORE,
  });
}

export async function POST(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const secret = process.env.EMAIL_UNSUBSCRIBE_SECRET;
  const scope = scopeOf(request);
  const userId = secret ? readUnsubscribeToken(token, secret, scope) : null;
  const fromPage = request.nextUrl.searchParams.get("volta") === "1";
  if (!userId) {
    return NextResponse.json(
      { error: { code: "INVALID_TOKEN", message: "Link inválido." } },
      { status: 400, headers: NO_STORE },
    );
  }
  try {
    // Conta apagada: nada a registrar, e a resposta é a mesma.
    if (scope === "pedido-de-seguir") {
      await createNotificationEmailRepository(getDb()).optOutOfFollowRequests(
        userId,
      );
    } else {
      await createEmailNoticeRepository(getDb()).optOutOfAnnouncements(userId);
    }
  } catch (cause) {
    console.error("Falha ao registrar o descadastro de e-mail:", cause);
    Sentry.captureException(cause);
    return NextResponse.json(
      { error: { code: "INTERNAL", message: "Não foi possível concluir." } },
      { status: 500, headers: NO_STORE },
    );
  }
  if (fromPage) {
    return NextResponse.redirect(pageUrl(request, token, true), {
      status: 303,
      headers: NO_STORE,
    });
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
