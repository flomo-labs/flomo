// Gera os modelos de e-mail de autenticação (docs/emails/*.html) a partir de uma
// estrutura única (cabeçalho com logo, cartão, rodapé). Rode `node scripts/emails/gerar.mjs`
// depois de mudar texto ou cores, e cole o HTML novo nos painéis do Supabase (docs/deploy.md, H.1).
// Cores: equivalentes em hex dos tokens de src/app/globals.css (e-mail não lê o CSS do app).
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SITE = "https://www.flomo.com.br";

// Tema claro (padrão) e escuro (prefers-color-scheme) em hex.
export const cores = {
  claro: {
    fundo: "#f6f2f2", // --background
    cartao: "#ffffff", // --surface
    texto: "#131111", // --foreground
    apoio: "#5d5d5d", // --muted-foreground
    link: "#af004e", // --accent-text
  },
  escuro: {
    fundo: "#070606",
    cartao: "#161313",
    texto: "#fafafa",
    apoio: "#a1a1a1",
    link: "#ff6897",
  },
  botao: "#d30e63", // --primary (igual nos dois temas)
  botaoTexto: "#ffffff", // --primary-foreground
};

const fonte = "Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export const modelos = {
  "confirm-signup": {
    assunto: "Confirme seu e-mail no Flomo",
    resumo: "Falta só um passo para ativar sua conta no Flomo.",
    titulo: "Confirme seu e-mail",
    texto:
      "Falta só um passo para ativar sua conta e começar a acompanhar suas séries e filmes.",
    botao: "Confirmar e-mail",
    dica: "Abra o link no mesmo navegador em que você criou a conta.",
    rodape: "Se você não criou uma conta no Flomo, ignore esta mensagem.",
  },
  recovery: {
    assunto: "Redefina sua senha no Flomo",
    resumo: "Redefina a senha da sua conta no Flomo.",
    titulo: "Redefina sua senha",
    texto:
      "Recebemos um pedido para redefinir a senha da sua conta no Flomo. Use o botão abaixo para escolher uma senha nova.",
    botao: "Redefinir senha",
    dica: "O link vale por tempo limitado e só pode ser usado uma vez.",
    // Leva o token no próprio link: vale em qualquer navegador (#715).
    link: "{{ .SiteURL }}/auth/callback?next=/redefinir-senha&amp;token_hash={{ .TokenHash }}&amp;type=recovery",
    rodape:
      "Se você não pediu a redefinição, ignore esta mensagem: sua senha continua a mesma.",
  },
  "change-email": {
    assunto: "Confirme seu e-mail no Flomo",
    resumo: "Confirme o e-mail da sua conta no Flomo.",
    titulo: "Confirme seu novo e-mail",
    texto:
      "Você pediu para usar este e-mail para entrar na sua conta do Flomo. Confirme para ativá-lo.",
    botao: "Confirmar e-mail",
    dica: "Abra o link no mesmo navegador em que você fez o pedido.",
    rodape: "Se você não pediu isso, ignore esta mensagem: nada muda na sua conta.",
  },
};

export function gerar(m) {
  const { claro, escuro, botao, botaoTexto } = cores;
  const link = m.link ?? "{{ .ConfirmationURL }}";
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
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
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${m.resumo}</div>
<table role="presentation" class="fundo" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${claro.fundo};">
<tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
    <tr><td style="padding:0 4px 20px 4px;">
      <img class="logo-claro" src="${SITE}/emails/flomo-claro.png" alt="Flomo" width="118" height="36" style="display:block;border:0;height:36px;width:118px;color:${claro.texto};font-family:${fonte};font-size:20px;font-weight:800;">
      <img class="logo-escuro" src="${SITE}/emails/flomo-escuro.png" alt="Flomo" width="118" height="36" style="display:none;border:0;height:36px;width:118px;color:${escuro.texto};font-family:${fonte};font-size:20px;font-weight:800;">
    </td></tr>
    <tr><td class="cartao" style="background-color:${claro.cartao};border-radius:20px;padding:32px 28px;font-family:${fonte};">
      <h1 class="texto" style="margin:0 0 12px 0;font-size:24px;line-height:29px;font-weight:700;color:${claro.texto};">${m.titulo}</h1>
      <p class="apoio" style="margin:0 0 24px 0;font-size:14px;line-height:22px;color:${claro.apoio};">${m.texto}</p>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;">
        <tr><td align="center" bgcolor="${botao}" style="background-color:${botao};border-radius:999px;">
          <a href="${link}" style="display:inline-block;padding:12px 28px;font-size:14px;line-height:20px;font-weight:600;color:${botaoTexto};text-decoration:none;border-radius:999px;">${m.botao}</a>
        </td></tr>
      </table>
      <p class="apoio" style="margin:0 0 8px 0;font-size:12px;line-height:18px;color:${claro.apoio};">${m.dica}</p>
      <p class="apoio" style="margin:0;font-size:12px;line-height:18px;color:${claro.apoio};">O botão não funciona? Copie este endereço e cole no navegador:<br><a class="link" href="${link}" style="color:${claro.link};word-break:break-all;">${link}</a></p>
    </td></tr>
    <tr><td class="apoio" style="padding:20px 4px 0 4px;font-family:${fonte};font-size:12px;line-height:18px;color:${claro.apoio};">
      ${m.rodape}<br>
      Flomo &middot; <a class="apoio" href="${SITE}" style="color:${claro.apoio};">www.flomo.com.br</a>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>
`;
}

export function arquivos() {
  return Object.entries(modelos).map(([nome, m]) => [`docs/emails/${nome}.html`, gerar(m)]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const raiz = new URL("../../", import.meta.url);
  for (const [caminho, html] of arquivos()) writeFileSync(new URL(caminho, raiz), html);
}
