import * as Sentry from "@sentry/nextjs";
import { timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { dispatchNotificationEmails } from "../../../_email/notification-emails";

// Rotina diária dos e-mails de notificação (#828): pega o que o envio logo
// após a ação não levou (falha do provedor, sobra do lote). Chamada pelo
// agendador (vercel.json) com `Authorization: Bearer <CRON_SECRET>`.
// 30 envios cabem no tempo mesmo se cada um levar o prazo máximo (8 s).
export const maxDuration = 300;
const BATCH = 30;

const NO_STORE = { "cache-control": "private, no-store" };

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  // Sem segredo configurado a rota fica fechada, nunca aberta.
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Não autorizado." } },
      { status: 401, headers: NO_STORE },
    );
  }
  try {
    const result = await dispatchNotificationEmails(BATCH);
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (error) {
    console.error("Falha na rotina de e-mails de notificação:", error);
    Sentry.captureException(error);
    return NextResponse.json(
      { error: { code: "INTERNAL", message: "Falha no envio." } },
      { status: 500, headers: NO_STORE },
    );
  }
}
