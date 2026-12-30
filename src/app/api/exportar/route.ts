import * as Sentry from "@sentry/nextjs";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/app/_auth/session";
import { buildExportFiles } from "@/domain/account/export-files";
import {
  addTmdbIds,
  createAccountExportRepository,
} from "@/infra/db/data-export-repository";
import { withUser } from "@/infra/db/client";
import { zipFiles } from "@/infra/export/zip";
import { createRateLimiter } from "@/lib/rate-limit";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

// Download dos dados da própria conta (#90, LGPD). Vale também para quem está
// banido, por isso usa `getCurrentUser` e não `requireUser`.
export const maxDuration = 60;

const checkRate = createRateLimiter({
  limit: 3,
  windowMs: 10 * 60_000,
  maxKeys: 5000,
});

const NO_STORE = { "cache-control": "private, no-store" };

function error(code: string, message: string, status: number, headers = {}) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: { ...NO_STORE, ...headers } },
  );
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return error("UNAUTHENTICATED", "Entre na conta para exportar.", 401);
  }
  const rate = checkRate(user.id, Date.now());
  if (!rate.allowed) {
    return error("RATE_LIMITED", RATE_LIMITED_MESSAGE, 429, {
      "retry-after": String(rate.retryAfterSeconds),
    });
  }

  try {
    const data = await withUser(user.claims, (tx) =>
      createAccountExportRepository(tx).collect(user.id),
    );
    await addTmdbIds(data);
    const generatedAt = new Date();
    const { email } = user.claims;
    const zip = zipFiles(
      buildExportFiles(data, {
        email: typeof email === "string" ? email : null,
        generatedAt,
      }),
    );
    const day = generatedAt.toISOString().slice(0, 10);
    return new NextResponse(zip, {
      headers: {
        ...NO_STORE,
        "content-type": "application/zip",
        "content-disposition": `attachment; filename="flomo-dados-${day}.zip"`,
      },
    });
  } catch (cause) {
    console.error("Falha na exportação dos dados:", cause);
    Sentry.captureException(cause);
    return error("INTERNAL", "Não foi possível exportar os dados.", 500);
  }
}
