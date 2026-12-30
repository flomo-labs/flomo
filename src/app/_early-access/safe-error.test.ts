import { describe, expect, it } from "vitest";
import { safeError } from "./safe-error";

describe("safeError", () => {
  it("guarda o código do banco e descarta a mensagem", () => {
    const error = new Error("params: texto privado", {
      cause: { code: "42501" },
    });
    const safe = safeError("x", error);
    expect(safe.message).toBe("x failed (42501)");
    expect(safe.cause).toBeUndefined();
  });
});
