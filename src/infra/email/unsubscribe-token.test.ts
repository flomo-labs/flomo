import { describe, expect, it } from "vitest";
import {
  createUnsubscribeToken,
  readUnsubscribeToken,
} from "./unsubscribe-token";

const ID = "6f1c2f3e-8a4b-4d2e-9c11-0a1b2c3d4e5f";

describe("token de descadastro", () => {
  it("devolve o id quando a assinatura confere", () => {
    const token = createUnsubscribeToken(ID, "segredo");
    expect(readUnsubscribeToken(token, "segredo")).toBe(ID);
  });

  it("recusa outro segredo, assinatura adulterada e id trocado", () => {
    const token = createUnsubscribeToken(ID, "segredo");
    expect(readUnsubscribeToken(token, "outro")).toBeNull();
    expect(readUnsubscribeToken(`${token}x`, "segredo")).toBeNull();
    const outro = "11111111-2222-4333-8444-555555555555";
    const assinatura = token.split(".")[1];
    expect(
      readUnsubscribeToken(`${outro}.${assinatura}`, "segredo"),
    ).toBeNull();
  });

  it("recusa texto fora do formato", () => {
    for (const bad of ["", "abc", `${ID}`, `${ID}.`, `.x`, `${ID}.a.b`]) {
      expect(readUnsubscribeToken(bad, "segredo")).toBeNull();
    }
  });
});
