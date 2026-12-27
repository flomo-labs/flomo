import { describe, expect, it, vi } from "vitest";
import { extensionTokenSchema } from "../../src/contracts/extension";
import { checkToken, markWatched, TOKEN_PATTERN } from "./api";

const token = `flomo_ext_${"a".repeat(43)}`;
const input = { mediaType: "movie" as const, title: "Duna" };

const answer = (status: number, body: unknown) =>
  vi.fn<typeof fetch>(async () => Response.json(body, { status }));

describe("api da extensão", () => {
  it("aceita o mesmo formato de token do contrato", () => {
    for (const value of [token, `${token}a`, "flomo_ext_curto", "outro"]) {
      expect(TOKEN_PATTERN.test(value)).toBe(
        extensionTokenSchema.safeParse(value).success,
      );
    }
  });

  it("envia o token só no cabeçalho, sem cookies", async () => {
    const fetcher = answer(200, { status: "marked" });
    await expect(
      markWatched("https://flomo", token, input, fetcher),
    ).resolves.toEqual({ status: "marked" });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe("https://flomo/api/extensao/assistidos");
    expect(init).toMatchObject({
      credentials: "omit",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(input),
    });
  });

  it("repassa a mensagem de erro da API", async () => {
    const fetcher = answer(404, {
      error: { code: "NO_MATCH", message: "Título não encontrado." },
    });
    await expect(markWatched("u", token, input, fetcher)).resolves.toEqual({
      status: "error",
      code: "NO_MATCH",
      message: "Título não encontrado.",
    });
  });

  it("avisa quando não há conexão", async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error("x"));
    await expect(
      markWatched("u", token, input, fetcher),
    ).resolves.toMatchObject({ code: "OFFLINE" });
  });

  it("confere o token sem marcar nada", async () => {
    const bad = { error: { code: "INVALID_INPUT", message: "Dados." } };
    await expect(
      checkToken("u", token, answer(400, bad)),
    ).resolves.toEqual({ status: "connected" });
    await expect(
      checkToken("u", token, answer(401, {})),
    ).resolves.toMatchObject({ code: "UNAUTHORIZED" });
    const fetcher = answer(400, bad);
    await checkToken("u", "errado", fetcher);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
