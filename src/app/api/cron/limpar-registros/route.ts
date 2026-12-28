import * as Sentry from "@sentry/nextjs";
import { timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { purgeAccessLogs } from "@/infra/db/access-log-repository";

// Apaga os registros de acesso com mais de 6 meses (#90), uma vez por dia. Mesma
// autenticação das outras rotinas: `Authorization: Bearer <CRON_SECRET>`.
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
    const deleted = await purgeAccessLogs();
    return NextResponse.json({ deleted }, { headers: NO_STORE });
  } catch (error) {
    console.error("Falha na limpeza dos registros de acesso:", error);
    Sentry.captureException(error);
    return NextResponse.json(
      { error: { code: "INTERNAL", message: "Falha na limpeza." } },
      { status: 500, headers: NO_STORE },
    );
  }
}
