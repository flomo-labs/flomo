import {
  type NextFetchEvent,
  type NextRequest,
  NextResponse,
} from "next/server";
import { createCookieAuth, verifyAccessToken } from "@/infra/auth/supabase";
import { recordAccess } from "./app/_access/record-access";
import { parseBearerToken } from "./app/_auth/bearer";
import {
  FOLLOWING_PATH,
  shouldRedirectToStart,
} from "./app/_profile/start-screen-path";

// Renova o token de sessão antes da renderização e grava os cookies novos na
// resposta (Server Components não conseguem gravar cookies). Não decide
// acesso: cada página, Server Action e rota confere o usuário por conta
// própria (ver app/_auth/session.ts). Também grava o registro de acesso de quem
// está logado (#90), depois da resposta.
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  let response = NextResponse.next({ request });

  const auth = createCookieAuth({
    getAll() {
      return request.cookies.getAll();
    },
    setAll(cookiesToSet, headers) {
      for (const { name, value } of cookiesToSet) {
        request.cookies.set(name, value);
      }
      response = NextResponse.next({ request });
      for (const { name, value, options } of cookiesToSet) {
        response.cookies.set(name, value, options);
      }
      // Resposta com cookie de sessão nunca pode ir para cache compartilhado.
      for (const [key, value] of Object.entries(headers)) {
        response.headers.set(key, value);
      }
    },
  });

  const claims = await auth.getClaims();
  event.waitUntil(recordRequestAccess(request, claims));

  // Quem está logado não vê a landing: a raiz leva ao Seguintes.
  if (
    shouldRedirectToStart({
      method: request.method,
      pathname: request.nextUrl.pathname,
      fetchMode: request.headers.get("sec-fetch-mode"),
      fetchDest: request.headers.get("sec-fetch-dest"),
      signedIn: claims !== null,
    })
  ) {
    const redirect = NextResponse.redirect(
      new URL(FOLLOWING_PATH, request.url),
    );
    // Mantém os cookies de sessão renovados acima.
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    redirect.headers.set("cache-control", "private, no-store");
    return redirect;
  }

  return response;
}

// Sessão do cookie (web) ou o token Bearer (aplicativo).
async function recordRequestAccess(
  request: NextRequest,
  cookieClaims: Parameters<typeof recordAccess>[0] | null,
) {
  const token = parseBearerToken(request.headers.get("authorization"));
  const claims =
    token === null
      ? cookieClaims
      : token === "invalid"
        ? null
        : await verifyAccessToken(token);
  if (claims) await recordAccess(claims, request.headers);
}

export const config = {
  matcher: [
    // Tudo, menos arquivos estáticos, imagens, as sugestões da busca (pública,
    // sem sessão, e a resposta vai para o cache compartilhado), as rotas do
    // agendador e as de e-mail (sem sessão, autenticadas por segredo ou token).
    "/((?!_next/static|_next/image|favicon.ico|api/sugestoes|api/cron|api/emails|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
