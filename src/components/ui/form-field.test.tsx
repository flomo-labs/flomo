import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FormField } from "./form-field";
import { Input } from "./input";

function render(props: Partial<Parameters<typeof FormField>[0]> = {}) {
  return renderToStaticMarkup(
    <FormField id="email" label="E-mail" {...props}>
      {(control) => <Input {...control} name="email" />}
    </FormField>,
  );
}

describe("FormField (#542)", () => {
  it("liga o rótulo ao campo e não marca erro por padrão", () => {
    const html = render();
    expect(html).toContain('for="email"');
    expect(html).toContain('id="email"');
    expect(html).not.toContain('aria-invalid="');
    expect(html).not.toContain('aria-describedby="');
    expect(html).not.toContain("role=");
  });

  it("ajuda entra no aria-describedby", () => {
    const html = render({ hint: "Mínimo de 8 caracteres." });
    expect(html).toContain('aria-describedby="email-dica"');
    expect(html).toContain('id="email-dica"');
  });

  it("erro: role=alert, aria-invalid e aria-describedby (erro antes da ajuda)", () => {
    const html = render({ hint: "Dica", error: "Digite um e-mail válido." });
    expect(html).toContain('role="alert"');
    expect(html).toContain('id="email-erro"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="email-erro email-dica"');
    expect(html).toContain("Digite um e-mail válido.");
  });

  it("invalid marca o campo sem desenhar mensagem; ids extras entram", () => {
    const html = render({ invalid: true, describedBy: "outra-ajuda" });
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="outra-ajuda"');
    expect(html).not.toContain('role="alert"');
  });

  it("labelHidden deixa o rótulo só para leitor de tela", () => {
    expect(render({ labelHidden: true })).toContain("sr-only");
  });
});
