import { describe, expect, it } from "vitest";
import { buildNotificationEmail } from "./notification-emails";
import { readUnsubscribeToken } from "./unsubscribe-token";

const USER = "6f1c2f3e-8a4b-4d2e-9c11-0a1b2c3d4e5f";
const options = {
  unsubscribeSecret: "segredo",
  env: { NEXT_PUBLIC_SITE_URL: "https://exemplo.com/" },
};
const recipient = {
  userId: USER,
  email: "a@exemplo.com",
  sourceId: "11111111-2222-4333-8444-555555555555",
};

describe("e-mail das notificações", () => {
  it("põe o descadastro só no pedido de seguir, com token próprio", () => {
    const email = buildNotificationEmail(
      { ...recipient, type: "follow_request" },
      options,
    );
    const header = email.headers?.["List-Unsubscribe"] ?? "";
    const token = decodeURIComponent(header.match(/token=([^>]+)>/)![1]);
    expect(header).toContain("tipo=pedido-de-seguir");
    expect(readUnsubscribeToken(token, "segredo", "pedido-de-seguir")).toBe(
      USER,
    );
    expect(readUnsubscribeToken(token, "segredo")).toBeNull();
    expect(email.text).toContain("https://exemplo.com/notificacoes");
    expect(email.text).toContain("/emails/descadastrar?tipo=pedido-de-seguir");
  });

  it.each([
    "moderation_notice",
    "moderation_sanction",
    "contest_outcome",
  ] as const)("não oferece descadastro em %s", (type) => {
    const email = buildNotificationEmail({ ...recipient, type }, options);
    expect(email.headers).toBeUndefined();
    expect(email.html).not.toContain("descadastrar");
    expect(email.text).toContain("https://exemplo.com/avisos-da-moderacao");
  });
});
