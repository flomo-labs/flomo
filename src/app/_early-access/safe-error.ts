// O erro de uma consulta traz os parâmetros na mensagem, e aqui eles incluem o
// texto de quem respondeu. Para o Sentry vai só o código do Postgres.
export function safeError(context: string, error: unknown): Error {
  const e = (error ?? {}) as { code?: unknown; cause?: { code?: unknown } };
  const code = e.cause?.code ?? e.code;
  return new Error(
    `${context} failed (${typeof code === "string" ? code : "unknown"})`,
  );
}
