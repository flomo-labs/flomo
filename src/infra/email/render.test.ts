import { describe, expect, it } from "vitest";
import { renderEmailHtml, renderEmailText } from "./render";

const content = {
  subject: "Assunto <b>",
  preheader: "Resumo",
  title: "Título & mais",
  paragraphs: ["Primeiro.", "Segundo com <script>alert(1)</script>."],
  button: { label: "Ver", url: "https://www.flomo.com.br/x?a=1&b=2" },
  reason: "Você recebeu este e-mail porque tem uma conta no Flomo.",
  unsubscribe: {
    url: "https://www.flomo.com.br/emails/descadastrar?token=t",
    label: "Não quero receber avisos por e-mail",
  },
};

describe("modelo de e-mail do app", () => {
  it("escapa o texto e mantém o link do botão válido em HTML", () => {
    const html = renderEmailHtml(content);
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("Título &amp; mais");
    expect(html).toContain('href="https://www.flomo.com.br/x?a=1&amp;b=2"');
    expect(html).toContain("Não quero receber avisos por e-mail");
    expect(html).toContain("prefers-color-scheme: dark");
    expect(html).toContain("https://www.flomo.com.br/privacidade");
    expect(html).toContain("mailto:contato@flomo.com.br");
  });

  it("gera a versão em texto com os dois links", () => {
    const text = renderEmailText(content);
    expect(text).toContain("Ver: https://www.flomo.com.br/x?a=1&b=2");
    expect(text).toContain(content.unsubscribe.url);
    expect(text).toContain("https://www.flomo.com.br/privacidade");
  });

  it("não traz link de descadastro no e-mail fixo", () => {
    const fixed = { ...content, unsubscribe: undefined };
    expect(renderEmailHtml(fixed)).not.toContain("descadastrar");
    expect(renderEmailText(fixed)).not.toContain("descadastrar");
  });
});
