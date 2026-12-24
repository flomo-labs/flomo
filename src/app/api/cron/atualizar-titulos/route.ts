import * as Sentry from "@sentry/nextjs";
import { timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import { refreshDueTitles } from "@/domain/catalog/refresh-due-titles";
import { createCatalogDeps } from "@/infra/catalog";

// Atualização diária das datas de lançamento (#740). Chamada pelo agendador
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
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (error) {
    console.error("Falha na atualização diária de títulos:", error);
    Sentry.captureException(error);
    return NextResponse.json(
      { error: { code: "INTERNAL", message: "Falha na atualização." } },
      { status: 500, headers: NO_STORE },
    );
  }
}
