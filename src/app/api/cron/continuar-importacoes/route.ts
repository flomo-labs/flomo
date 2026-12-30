import * as Sentry from "@sentry/nextjs";
import { timingSafeEqual } from "node:crypto";
import { after, type NextRequest, NextResponse } from "next/server";
import {
  isQueueMissing,
  listStalledImportJobs,
} from "@/infra/db/import-job-repository";
import {
  continueElsewhere,
  IMPORT_RUN_BUDGET_MS,
  runImportJob,
  waitForRetry,
} from "../../../_import/process-job";

// Retoma as importações paradas na fila (#580). Chamada pelo próprio servidor
// quando o tempo de uma execução acaba e, por garantia, uma vez por dia pelo
// agendador (vercel.json), com `Authorization: Bearer <CRON_SECRET>`. Responde
// logo e grava depois da resposta.
export const maxDuration = 300;
const BATCH = 3;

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
    const jobs = await listStalledImportJobs(BATCH);
    after(async () => {
      const deadline = Date.now() + IMPORT_RUN_BUDGET_MS;
      let pending = false;
      let retry = false;
      for (const job of jobs) {
        if (Date.now() >= deadline) {
          pending = true;
          break;
        }
        const result = await runImportJob(job.userId, job.batchId, deadline);
        // Lote cheio e avançando: pode haver mais na fila.
        pending ||=
          result === "more" || (result === "done" && jobs.length === BATCH);
        retry ||= result === "retry";
      }
      if (retry) await waitForRetry();
      if (pending || retry) await continueElsewhere();
    });
    return NextResponse.json({ found: jobs.length }, { headers: NO_STORE });
  } catch (error) {
    if (isQueueMissing(error)) {
      return NextResponse.json({ found: 0 }, { headers: NO_STORE });
    }
    console.error("Falha ao retomar as importações:", error);
    Sentry.captureException(error);
    return NextResponse.json(
      { error: { code: "INTERNAL", message: "Falha ao retomar." } },
      { status: 500, headers: NO_STORE },
    );
  }
}
