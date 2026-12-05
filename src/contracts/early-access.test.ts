import { describe, expect, it } from "vitest";
import {
  createInviteCodeInputSchema,
  grantAccessInputSchema,
  normalizeInviteCode,
  redeemInviteCodeInputSchema,
} from "./early-access";

describe("contratos do acesso antecipado", () => {
  it("normaliza o código: maiúsculas e sem separadores", () => {
    expect(normalizeInviteCode(" ab2c-d3ef gh4j ")).toBe("AB2CD3EFGH4J");
  });

  it("resgate exige 12 caracteres depois de normalizar", () => {
    expect(
      redeemInviteCodeInputSchema.safeParse({ code: "ab2c-d3ef-gh4j" }),
    ).toMatchObject({ success: true, data: { code: "AB2CD3EFGH4J" } });
    expect(
      redeemInviteCodeInputSchema.safeParse({ code: "curto" }).success,
    ).toBe(false);
  });

  it("liberar aceita handle ou e-mail, e e-mail é normalizado", () => {
    expect(
      grantAccessInputSchema.safeParse({ handle: "Pessoa.Teste" }),
    ).toMatchObject({
      success: true,
      data: { handle: "pessoa.teste" },
    });
    expect(
      grantAccessInputSchema.safeParse({ email: " A@B.com " }),
    ).toMatchObject({
      success: true,
      data: { email: "a@b.com" },
    });
    expect(grantAccessInputSchema.safeParse({}).success).toBe(false);
  });

  it("código de convite: limite entre 1 e 1000 e validade ISO", () => {
    expect(
      createInviteCodeInputSchema.safeParse({ maxUses: 1001 }).success,
    ).toBe(false);
    const ok = createInviteCodeInputSchema.safeParse({
      maxUses: 3,
      expiresAt: "2030-01-01T00:00:00Z",
    });
    expect(ok.success && ok.data.expiresAt instanceof Date).toBe(true);
  });
});
