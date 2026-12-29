import { describe, expect, it } from "vitest";
import { noticeEmails } from "@/content/notice-emails";
import { planNoticeEmail } from "./notice-emails";
import { readUnsubscribeToken } from "./unsubscribe-token";

const ID = "6f1c2f3e-8a4b-4d2e-9c11-0a1b2c3d4e5f";
const env = { NEXT_PUBLIC_SITE_URL: "https://www.flomo.com.br/" };

describe("planNoticeEmail", () => {
  it("devolve nulo para aviso que não existe", () => {
    expect(
      planNoticeEmail("nao-existe", { unsubscribeSecret: "s", env }),
    ).toBeNull();
  });

  it("monta o e-mail com botão, descadastro e chave de idempotência", () => {
    const plan = planNoticeEmail("biblioteca-no-perfil", {
      unsubscribeSecret: "s",
      env,
    });
    expect(plan).not.toBeNull();
    expect(plan!.audience.noticeId).toBe("biblioteca-no-perfil");
    const email = plan!.build({ userId: ID, email: "a@exemplo.com" });
    expect(email.to).toBe("a@exemplo.com");
    expect(email.html).toContain(
      'href="https://www.flomo.com.br/configuracoes/privacidade"',
    );
    expect(email.idempotencyKey).toBe(`aviso/biblioteca-no-perfil/${ID}`);
    expect(email.headers?.["List-Unsubscribe-Post"]).toBe(
      "List-Unsubscribe=One-Click",
    );
    const link = email.headers?.["List-Unsubscribe"] ?? "";
    const token = decodeURIComponent(
      link.split("token=")[1].replaceAll(">", ""),
    );
    expect(readUnsubscribeToken(token, "s")).toBe(ID);
    expect(email.text).toContain("/emails/descadastrar?token=");
  });

  it.each(Object.keys(noticeEmails))(
    "%s tem aviso correspondente e não usa ponto e vírgula",
    (id) => {
      const plan = planNoticeEmail(id, { unsubscribeSecret: "s", env });
      const email = plan!.build({ userId: ID, email: "a@exemplo.com" });
      expect(email.text.replace(/https?:\/\/\S+/g, "")).not.toContain(";");
    },
  );
});
