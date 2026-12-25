import * as Sentry from "@sentry/nextjs";
import { timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import {
  refreshDueTitles,
  type RefreshDueTitlesResult,
} from "@/domain/catalog/refresh-due-titles";
import { createCatalogDeps } from "@/infra/catalog";

// Atualização das datas de lançamento (#740), várias vezes ao dia. Chamada pelo agendador
// (hoje o Vercel Cron, ver vercel.json), que manda `Authorization: Bearer
// <CRON_SECRET>`. Sem sessão: o proxy não passa por aqui.
export const maxDuration = 60;

const NO_STORE = { "cache-control": "private, no-store" };

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  // Sem segredo configurado a rota fica fechada, nunca aberta.
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// Só contagens, sem título nem usuário. O registro da Vercel dura pouco no
// plano atual, então a fila cheia também vai ao Sentry, que guarda o histórico.
async function report(result: RefreshDueTitlesResult) {
  console.log("Atualização de títulos:", JSON.stringify(result));
  if (!result.queueFull && !result.stoppedByTime) return;
  Sentry.captureMessage("Atualização de títulos: fila cheia", {
    level: "warning",
    extra: { ...result },
  });
  // Sem isto a função pode encerrar antes do envio.
  await Sentry.flush(2000);
}

export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Não autorizado." } },
      { status: 401, headers: NO_STORE },
    );
  }
  try {
    // Aqui não há resposta de página para esperar: a atualização roda inteira
    // antes de responder, então não há tarefa em segundo plano.
    const deps = createCatalogDeps((task) => {
      void task().catch((error: unknown) => Sentry.captureException(error));
    });
    const result = await refreshDueTitles(deps);
    await report(result);
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (error) {
    console.error("Falha na atualização de títulos:", error);
    Sentry.captureException(error);
    return NextResponse.json(
      { error: { code: "INTERNAL", message: "Falha na atualização." } },
      { status: 500, headers: NO_STORE },
    );
  }
}
