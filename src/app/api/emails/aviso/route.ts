import * as Sentry from "@sentry/nextjs";
import { timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { planNoticeEmail } from "@/infra/email/notice-emails";
import {
  countPendingNotice,
  deliverNotice,
  MAX_PER_CALL,
} from "@/app/_notice-emails/delivery";

// Envio único de um aviso por e-mail a quem já tem conta (#783). Rota
// protegida por segredo (`EMAIL_JOB_SECRET`), sem sessão (o proxy não passa
// por aqui). O envio do dia a dia é pelo botão do admin.
//
//   POST /api/emails/aviso?aviso=<id>[&ensaio=1][&usuario=<uuid>][&limite=<n>]
//
// - `ensaio=1`: só conta quem receberia, sem enviar nada.
// - `usuario`: envia só a essa conta (teste do primeiro envio).
// - `limite`: pessoas por chamada (padrão e máximo de 50, por causa do limite
//   da Resend e do tempo da função). Repetir a chamada continua de onde parou
//   e nunca reenvia: a resposta traz `remaining`.
export const maxDuration = 60;

const NO_STORE = { "cache-control": "private, no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function error(code: string, message: string, status: number) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: NO_STORE },
  );
}

function authorized(request: NextRequest): boolean {
  const secret = process.env.EMAIL_JOB_SECRET;
  // Sem segredo configurado a rota fica fechada, nunca aberta.
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return error("UNAUTHORIZED", "Não autorizado.", 401);
  }
  const params = request.nextUrl.searchParams;
  const noticeId = params.get("aviso") ?? "";
  const onlyUserId = params.get("usuario") ?? undefined;
  if (onlyUserId !== undefined && !UUID.test(onlyUserId)) {
    return error("INVALID_INPUT", "Parâmetro usuario inválido.", 400);
  }
  const limit = Math.min(
    Math.max(
      Number.parseInt(params.get("limite") ?? "", 10) || MAX_PER_CALL,
      1,
    ),
    MAX_PER_CALL,
  );
  const unsubscribeSecret = process.env.EMAIL_UNSUBSCRIBE_SECRET;
  if (!unsubscribeSecret) {
    return error(
      "NOT_CONFIGURED",
      "EMAIL_UNSUBSCRIBE_SECRET não está definida.",
      500,
    );
  }
  const plan = planNoticeEmail(noticeId, { unsubscribeSecret, onlyUserId });
  if (!plan) {
    return error("NOT_FOUND", "Aviso sem e-mail definido.", 404);
  }

  try {
    if (params.get("ensaio") === "1") {
      const pending = await countPendingNotice(plan);
      return NextResponse.json(
        { dryRun: true, pending },
        { headers: NO_STORE },
      );
    }
    const result = await deliverNotice(plan, limit);
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (cause) {
    console.error("Falha no envio do aviso por e-mail:", cause);
    Sentry.captureException(cause);
    return error("INTERNAL", "Falha no envio.", 500);
  }
}
