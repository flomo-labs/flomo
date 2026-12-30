import { describe, expect, it } from "vitest";
import { consumeActionLimit } from "./action-limit-repository";
import { type Db } from "./client";

const claims = { sub: "00000000-0000-4000-8000-000000000001" };

const failing = (code: string) =>
  ({
    transaction: () =>
      Promise.reject(new Error("falhou", { cause: { code } })),
  }) as unknown as Db;

describe("consumeActionLimit", () => {
  it("aceita enquanto a função do banco ainda não existe", async () => {
    await expect(
      consumeActionLimit(claims, "avatar", failing("42883")),
    ).resolves.toBe(true);
  });

  it("repassa os outros erros do banco", async () => {
    await expect(
      consumeActionLimit(claims, "avatar", failing("08006")),
    ).rejects.toThrow("falhou");
  });
});
