import { type NextRequest, NextResponse, after } from "next/server";
import { extensionTokenSchema } from "@/contracts/extension";
import {
  markFromPlayer,
  type MarkFromPlayerErrorCode,
} from "@/domain/extension/mark-from-player";
import { createCatalogDeps } from "@/infra/catalog";
import { createRateLimit } from "@/infra/catalog/rate-limit";
import { getDb, withUser } from "@/infra/db/client";
import { resolveExtensionToken } from "@/infra/db/extension-token-repository";
import { createLibraryRepository } from "@/infra/db/library-repository";
import { hashExtensionToken } from "@/infra/extension/token";
import { parseBearerToken } from "../../../_auth/bearer";
import { isRestrictionError } from "../../../_moderation/restriction-guard";

// Marcar como assistido a partir da extensão de navegador (#225). Sem sessão
// (o proxy não passa por aqui): a credencial é o token da extensão, que só
// abre esta rota.
//
//   POST /api/extensao/assistidos
//   Authorization: Bearer flomo_ext_…
//   Corpo: `extensionWatchedInputSchema` (contracts/extension.ts)
//
// Responde 200 com `marked`, `already_marked` ou `ambiguous` (com os
// candidatos, para reenviar o pedido com `ref`).
export const maxDuration = 30;

const NO_STORE = { "cache-control": "private, no-store" };

// Por conta e por instância do servidor.
const limit = createRateLimit({ max: 30, windowMs: 60_000 });

const STATUS: Partial<Record<MarkFromPlayerErrorCode, number>> = {
  INVALID_INPUT: 400,
  NO_MATCH: 404,
  TITLE_NOT_FOUND: 404,
  EPISODE_NOT_FOUND: 404,
  CATALOG_UNAVAILABLE: 503,
};

function error(code: string, message: string, status: number) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: NO_STORE },
  );
}

async function ownerOf(request: NextRequest): Promise<string | null> {
  const token = extensionTokenSchema.safeParse(
    parseBearerToken(request.headers.get("authorization")),
  );
  if (!token.success) return null;
  return resolveExtensionToken(getDb(), hashExtensionToken(token.data));
}

export async function POST(request: NextRequest) {
  const userId = await ownerOf(request);
  if (!userId) {
    return error("UNAUTHORIZED", "Token inválido ou revogado.", 401);
  }
  if (!limit.allow(userId)) {
    return error("RATE_LIMITED", "Muitos pedidos. Espere um minuto.", 429);
  }
  const body: unknown = await request.json().catch(() => null);
  try {
    const result = await markFromPlayer(
      {
        catalog: createCatalogDeps((task) =>
          after(async () => {
            try {
              await task();
            } catch (failure) {
              console.error("Falha ao atualizar o cache do catálogo:", failure);
            }
          }),
        ),
        inLibrary: (fn) =>
          withUser({ sub: userId }, (tx) => fn(createLibraryRepository(tx))),
        now: () => new Date(),
      },
      { id: userId },
      body,
    );
    if (!result.ok) {
      const { code, message } = result.error;
      return error(code, message, STATUS[code] ?? 400);
    }
    return NextResponse.json(result.value, { headers: NO_STORE });
  } catch (failure) {
    if (isRestrictionError(failure)) {
      return error("ACCOUNT_RESTRICTED", "Sua conta está restrita.", 403);
    }
    throw failure;
  }
}
