import { describe, expect, it } from "vitest";
import {
  authModeFromParam,
  passwordsMatch,
  validateAuthFields,
} from "./auth-mode";

describe("authModeFromParam", () => {
  it("abre em criar conta só com modo=criar", () => {
    expect(authModeFromParam("criar")).toBe("signUp");
  });

  it("abre em entrar nos demais casos", () => {
    expect(authModeFromParam(undefined)).toBe("signIn");
    expect(authModeFromParam("entrar")).toBe("signIn");
    expect(authModeFromParam("outro")).toBe("signIn");
    expect(authModeFromParam(["criar", "criar"])).toBe("signIn");
  });
});

describe("passwordsMatch", () => {
  it("aceita senhas iguais", () => {
    expect(passwordsMatch("senha-segura-1", "senha-segura-1")).toBe(true);
  });

  it("recusa senhas diferentes, inclusive por maiúscula ou espaço", () => {
    expect(passwordsMatch("senha-segura-1", "senha-segura-2")).toBe(false);
    expect(passwordsMatch("Senha-segura-1", "senha-segura-1")).toBe(false);
    expect(passwordsMatch("senha-segura-1", "senha-segura-1 ")).toBe(false);
  });
});

describe("validateAuthFields", () => {
  it("pede e-mail e senha vazios ao entrar", () => {
    expect(validateAuthFields({ email: " ", password: "" }, "signIn")).toEqual({
      email: "Informe seu e-mail.",
      password: "Informe sua senha.",
    });
  });

  it("recusa e-mail sem formato", () => {
    expect(
      validateAuthFields({ email: "a@b", password: "x" }, "signIn").email,
    ).toMatch(/não parece válido/);
  });

  it("ao entrar não exige tamanho de senha", () => {
    expect(
      validateAuthFields({ email: "a@b.co", password: "x" }, "signIn"),
    ).toEqual({});
  });

  it("ao criar conta exige 8 caracteres e a confirmação igual", () => {
    expect(
      validateAuthFields(
        { email: "a@b.co", password: "curta", confirmPassword: "" },
        "signUp",
      ),
    ).toEqual({
      password: "Use pelo menos 8 caracteres.",
      confirmPassword: "Repita a senha.",
    });
    expect(
      validateAuthFields(
        { email: "a@b.co", password: "senha-segura-1", confirmPassword: "x" },
        "signUp",
      ).confirmPassword,
    ).toBe("As senhas não são iguais.");
    expect(
      validateAuthFields(
        {
          email: "a@b.co",
          password: "senha-segura-1",
          confirmPassword: "senha-segura-1",
        },
        "signUp",
      ),
    ).toEqual({});
  });
});
