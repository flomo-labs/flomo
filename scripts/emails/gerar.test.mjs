import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { arquivos } from "./gerar.mjs";

describe("modelos de e-mail de autenticação", () => {
  const raiz = new URL("../../", import.meta.url);

  it.each(arquivos())("%s está em dia com o gerador", (caminho, html) => {
    // Falhou? Rode `node scripts/emails/gerar.mjs` e cole o HTML novo nos painéis do Supabase.
    expect(readFileSync(new URL(caminho, raiz), "utf8")).toBe(html);
  });

  it.each(arquivos())("%s mantém a variável do link", (caminho, html) => {
    expect(html).toContain(
      caminho.endsWith("recovery.html")
        ? "{{ .SiteURL }}/auth/callback?next=/redefinir-senha&amp;token_hash={{ .TokenHash }}&amp;type=recovery"
        : "{{ .ConfirmationURL }}",
    );
  });
});
