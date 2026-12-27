// Chamada à API de marcação (#225). O token só sai do navegador no cabeçalho
// deste pedido.
import type { ExtensionWatchedInput } from "../../src/contracts/extension";
import type { ExtensionCandidate } from "../../src/domain/extension/mark-from-player";

// O mesmo formato de `extensionTokenSchema`, sem levar o zod para o pacote
// (conferido no teste).
export const TOKEN_PATTERN = /^flomo_ext_[A-Za-z0-9_-]{43}$/;

export type ApiResult =
  | { status: "marked" | "already_marked" }
  | { status: "ambiguous"; candidates: ExtensionCandidate[] }
  | { status: "connected" }
  | { status: "error"; code: string; message: string };

const failure = (code: string, message: string): ApiResult => ({
  status: "error",
  code,
  message,
});

const INVALID_TOKEN = failure(
  "UNAUTHORIZED",
  "Token inválido ou revogado. Gere outro no Flomo e conecte de novo.",
);

async function post(
  baseUrl: string,
  token: string,
  body: unknown,
  fetcher: typeof fetch,
): Promise<{ status: number; body: unknown } | null> {
  try {
    const response = await fetcher(`${baseUrl}/api/extensao/assistidos`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      credentials: "omit",
      signal: AbortSignal.timeout(35_000),
    });
    return {
      status: response.status,
      body: await response.json().catch(() => null),
    };
  } catch {
    return null;
  }
}

const OFFLINE = failure(
  "OFFLINE",
  "Não foi possível falar com o Flomo. Confira a conexão e tente de novo.",
);

function readError(body: unknown): ApiResult {
  const error = (body as { error?: { code?: string; message?: string } } | null)
    ?.error;
  return error?.code && error.message
    ? failure(error.code, error.message)
    : failure("UNKNOWN", "O Flomo não respondeu como esperado. Tente de novo.");
}

export async function markWatched(
  baseUrl: string,
  token: string,
  input: ExtensionWatchedInput,
  fetcher: typeof fetch = fetch,
): Promise<ApiResult> {
  const response = await post(baseUrl, token, input, fetcher);
  if (!response) return OFFLINE;
  if (response.status === 401) return INVALID_TOKEN;
  if (response.status !== 200) return readError(response.body);
  const result = response.body as ApiResult | null;
  return result?.status === "marked" ||
    result?.status === "already_marked" ||
    result?.status === "ambiguous"
    ? result
    : readError(null);
}

// Confere o token sem marcar nada: com um corpo vazio, a API responde 400 a um
// token válido e 401 a um inválido.
export async function checkToken(
  baseUrl: string,
  token: string,
  fetcher: typeof fetch = fetch,
): Promise<ApiResult> {
  if (!TOKEN_PATTERN.test(token)) return INVALID_TOKEN;
  const response = await post(baseUrl, token, {}, fetcher);
  if (!response) return OFFLINE;
  if (response.status === 401) return INVALID_TOKEN;
  return response.status === 400
    ? { status: "connected" }
    : readError(response.body);
}
