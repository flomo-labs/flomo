import { type NextRequest, NextResponse } from "next/server";
import { RESET_PASSWORD_PATH, safeNextPath } from "../../_auth/redirect";
import { resolveSiteUrl } from "../../_auth/site-url";
import { getRequestAuth, toCurrentUser } from "../../_auth/session";
import { destinationAfterLogin } from "../../_profile/queries";

// Volta do Google e dos links de e-mail: troca o código (ou o token da
// redefinição de senha) pela sessão, que grava o cookie, e manda quem ainda tem
// handle provisório escolher o definitivo.
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const site =
    resolveSiteUrl(process.env, request.nextUrl.host) ?? request.nextUrl.origin;
  // Link de redefinição que vale em qualquer navegador (docs/emails/recovery.html).
  // Só o tipo "recovery" é aceito, e o destino é sempre a tela da senha nova.
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  if (tokenHash && request.nextUrl.searchParams.get("type") === "recovery") {
    const auth = await getRequestAuth();
    await auth.completeRecovery(tokenHash);
    // Sem sessão, a própria tela explica que o link venceu.
    return NextResponse.redirect(new URL(RESET_PASSWORD_PATH, site));
  }
  // Link de redefinição de senha: sem sessão, a própria tela explica que o
  // link venceu e deixa pedir outro. Com sessão, vai direto para a senha nova
  // (mesmo com o nome de usuário provisório: antes de tudo, a conta é recuperada).
  const isReset = next === RESET_PASSWORD_PATH;
  const failure = NextResponse.redirect(
    new URL(
      isReset
        ? RESET_PASSWORD_PATH
        : `/entrar?erro=google&next=${encodeURIComponent(next)}`,
      site,
    ),
  );

  if (!code) return failure;
  const auth = await getRequestAuth();
  const user = toCurrentUser(await auth.completeSignIn(code));
  if (!user) return failure;
  if (isReset) return NextResponse.redirect(new URL(RESET_PASSWORD_PATH, site));

  return NextResponse.redirect(
    new URL(await destinationAfterLogin(user, next), site),
  );
}
