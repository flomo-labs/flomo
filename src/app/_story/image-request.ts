import { NextResponse } from "next/server";
import { getCurrentUser } from "@/app/_auth/session";
import { loadMyRestriction } from "@/app/_moderation/queries";
import { createRateLimiter } from "@/lib/rate-limit";
import { RATE_LIMITED_MESSAGE } from "@/contracts/rate-limit";

// Comum às rotas que desenham imagem para compartilhar (#956, #1023): sessão,
// conta banida, freio por usuário e resposta fora de cache compartilhado.
// Gerar a imagem custa processamento; o freio fica na memória da instância
// (parcial).
const checkRate = createRateLimiter({
  limit: 30,
  windowMs: 60_000,
  maxKeys: 5000,
});

const NO_STORE = { "cache-control": "private, no-store" };

export function imageError(
  code: string,
  message: string,
  status: number,
  headers = {},
) {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: { ...NO_STORE, ...headers } },
  );
}

export function imageResponse(png: ArrayBuffer, fileName: string) {
  return new Response(png, {
    headers: {
      ...NO_STORE,
      "content-type": "image/png",
      "content-disposition": `inline; filename="${fileName}"`,
    },
  });
}

export function imageFailure(context: string, cause: unknown) {
  console.error(context, cause);
  return imageError(
    "UNAVAILABLE",
    "Não foi possível gerar a imagem agora. Tente de novo.",
    503,
  );
}

// A pessoa que pode pedir a imagem, ou a resposta de recusa.
export async function imageRequester() {
  const user = await getCurrentUser();
  if (!user) {
    return {
      refused: imageError("UNAUTHENTICATED", "Entre para compartilhar.", 401),
    };
  }
  if ((await loadMyRestriction(user))?.kind === "banned") {
    return {
      refused: imageError("FORBIDDEN", "Conta sem acesso a esta ação.", 403),
    };
  }
  const rate = checkRate(user.id, Date.now());
  if (!rate.allowed) {
    return {
      refused: imageError("RATE_LIMITED", RATE_LIMITED_MESSAGE, 429, {
        "retry-after": String(rate.retryAfterSeconds),
      }),
    };
  }
  return { user };
}
