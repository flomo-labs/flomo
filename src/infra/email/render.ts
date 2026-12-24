// Modelo dos e-mails enviados pelo app (#783). Mesmo visual dos e-mails de
// conta de `scripts/emails/gerar.mjs` (cabeçalho com logo, cartão, rodapé;
// claro por padrão e escuro por prefers-color-scheme). As cores são os
// equivalentes em hex dos tokens de `src/app/globals.css`, porque e-mail não
// lê o CSS do app. Mudou lá, mude aqui.
export const EMAIL_SITE = "https://www.flomo.com.br";

const cores = {
  claro: {
    fundo: "#f6f2f2",
    cartao: "#ffffff",
    texto: "#131111",
    apoio: "#5d5d5d",
    link: "#af004e",
  },
  escuro: {
    fundo: "#070606",
    cartao: "#161313",
    texto: "#fafafa",
    apoio: "#a1a1a1",
    link: "#ff6897",
  },
  botao: "#d30e63",
  botaoTexto: "#ffffff",
};

const fonte =
  "Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export type EmailContent = {
  subject: string;
  // Linha de apoio que aparece na caixa de entrada.
  preheader: string;
  title: string;
  paragraphs: readonly string[];
  button: { label: string; url: string };
  // Frases fixas do rodapé (por que a pessoa recebeu).
  reason: string;
  // Link para não receber mais este e-mail. Ausente nos e-mails fixos.
  unsubscribe?: { url: string; label: string };
};

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function renderEmailHtml(c: EmailContent): string {
  const { claro, escuro, botao, botaoTexto } = cores;
  const paragraphs = c.paragraphs
    .map(
      (p, i) =>
        `<p class="apoio" style="margin:0 0 ${i === c.paragraphs.length - 1 ? 24 : 12}px 0;font-size:14px;line-height:22px;color:${claro.apoio};">${escapeHtml(p)}</p>`,
    )
    .join("\n      ");
  const button = escapeHtml(c.button.url);
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escapeHtml(c.subject)}</title>
<style>
.logo-escuro{display:none;}
@media (prefers-color-scheme: dark){
  .fundo{background-color:${escuro.fundo} !important;}
  .cartao{background-color:${escuro.cartao} !important;}
  .texto{color:${escuro.texto} !important;}
  .apoio{color:${escuro.apoio} !important;}
  .link{color:${escuro.link} !important;}
  .logo-claro{display:none !important;}
  .logo-escuro{display:block !important;}
}
</style>
</head>
<body class="fundo" style="margin:0;padding:0;background-color:${claro.fundo};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(c.preheader)}</div>
<table role="presentation" class="fundo" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${claro.fundo};">
<tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
    <tr><td style="padding:0 4px 20px 4px;">
      <img class="logo-claro" src="${EMAIL_SITE}/emails/flomo-claro.png" alt="Flomo" width="118" height="36" style="display:block;border:0;height:36px;width:118px;color:${claro.texto};font-family:${fonte};font-size:20px;font-weight:800;">
      <img class="logo-escuro" src="${EMAIL_SITE}/emails/flomo-escuro.png" alt="Flomo" width="118" height="36" style="display:none;border:0;height:36px;width:118px;color:${escuro.texto};font-family:${fonte};font-size:20px;font-weight:800;">
    </td></tr>
    <tr><td class="cartao" style="background-color:${claro.cartao};border-radius:20px;padding:32px 28px;font-family:${fonte};">
      <h1 class="texto" style="margin:0 0 12px 0;font-size:24px;line-height:29px;font-weight:700;color:${claro.texto};">${escapeHtml(c.title)}</h1>
      ${paragraphs}
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0;">
        <tr><td align="center" bgcolor="${botao}" style="background-color:${botao};border-radius:999px;">
          <a href="${button}" style="display:inline-block;padding:12px 28px;font-size:14px;line-height:20px;font-weight:600;color:${botaoTexto};text-decoration:none;border-radius:999px;">${escapeHtml(c.button.label)}</a>
        </td></tr>
      </table>
    </td></tr>
    <tr><td class="apoio" style="padding:20px 4px 0 4px;font-family:${fonte};font-size:12px;line-height:18px;color:${claro.apoio};">
      ${escapeHtml(c.reason)}<br>
      ${c.unsubscribe ? `<a class="link" href="${escapeHtml(c.unsubscribe.url)}" style="color:${claro.link};">${escapeHtml(c.unsubscribe.label)}</a><br>` : ""}
      <a class="apoio" href="${EMAIL_SITE}/privacidade" style="color:${claro.apoio};">Política de Privacidade</a> &middot; <a class="apoio" href="mailto:contato@flomo.com.br" style="color:${claro.apoio};">contato@flomo.com.br</a><br>
      Flomo &middot; <a class="apoio" href="${EMAIL_SITE}" style="color:${claro.apoio};">www.flomo.com.br</a>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>
`;
}

export function renderEmailText(c: EmailContent): string {
  return [
    c.title,
    "",
    ...c.paragraphs.flatMap((p) => [p, ""]),
    `${c.button.label}: ${c.button.url}`,
    "",
    "--",
    c.reason,
    ...(c.unsubscribe ? [`${c.unsubscribe.label}: ${c.unsubscribe.url}`] : []),
    `Política de Privacidade: ${EMAIL_SITE}/privacidade`,
    "Contato: contato@flomo.com.br",
    `Flomo · ${EMAIL_SITE}`,
    "",
  ].join("\n");
}
